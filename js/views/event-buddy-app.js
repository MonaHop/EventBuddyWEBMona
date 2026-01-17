// baut das UI (HTML) und reagiert auf User-Interaktionen
// Statt direkt am Model herumzuschreiben, werden CustomEvents rausgeschickt
// Der Controller hört diese Events und ruft Model-Methoden auf

export default class EventBuddyApp extends HTMLElement {
    constructor() {
        super();

        this.attachShadow({ mode: "open" });

        // Das Model wird später vom Controller gesetzt (setModel)
        this.model = null;

        //  default Filter-Zustand nur für die View:
        //  status: planned/done/all
        //  participantId: p1/p2/... oder all
        //  tagIds: Array von Tag-IDs die aktiv sind
        this.filters = { status: "all", participantId: "all", tagIds: [] };


        // Handler-Referenzen speichen damit sie (wenn nötig) sauber entfernt werden können
        // z.B. beim disconnectedCallback
        this._onModelChanged = () => this.update();
        this._onFilterChange = null;
        this._onNewEventClick = null;
        this._onModalCloseClick = null;
        this._onFormSubmit = null;
    }

    // Wird aufgerufen, wenn <event-buddy-app> im DOM auftaucht
    connectedCallback() {
        // Schutz, damit wir nicht zweimal alles rendern und doppelte Listener bekommen
        if (this._initialized) return;
        this._initialized = true;

        // Grundlayout (Shell) einmal aufbauen
        this.renderBaseLayout();

        // Listener für Buttons/Formular/Filter etc. registrieren
        this.setupEventListeners();

        // Falls das Model schon gesetzt wurde, bevor connectedCallback lief
        if (this.model) this.update();
    }

    // Wird aufgerufen, wenn das Element aus dem DOM entfernt wird
    disconnectedCallback() {
        // Wenn Model gesetzt ist-> lösen den dataChanged Listener wieder
        // (damit nichts weiter aufgerufen wird, wenn View "weg" ist)
        if (this.model) {
            this.model.removeEventListener("dataChanged", this._onModelChanged);
        }
    }

    // Hilfsfunktionen, damit querySelector immer im ShadowRoot passiert
    // (sonst würde querySelector am document suchen)
    $(selector) {
        return this.shadowRoot.querySelector(selector);
    }

    $all(selector) {
        return this.shadowRoot.querySelectorAll(selector);
    }

    // Der Controller steckt hier das Model rein
    setModel(model) {
        // Falls vorher schon ein Model hatten: alten Listener weg
        if (this.model) {
            this.model.removeEventListener("dataChanged", this._onModelChanged);
        }

        this.model = model;

        // hören auf Model-Updates
        // Sobald das Model "dataChanged" feuert, neu rendern
        this.model.addEventListener("dataChanged", this._onModelChanged);

        // Nur updaten, wenn die Shell schon existiert
        // (sonst würde querySelector im ShadowRoot fehlschlagen)
        if (this._initialized) this.update();
    }

    // Zentrale Render-Funktion:
    // Hier wird alles neu gezeichnet was dynamisch ist.
    // (Filter-Optionen, Event-Liste, Detailbereich)
    update() {
        if (!this.model) return;

        this.renderFilterOptions();
        this.renderEventList();
        this.renderDetailView();
    }

    // Baut die feste Grundstruktur (Sidebar + Main + Modal)
    // Das wird nur 1x gemacht
    renderBaseLayout() {

        this.shadowRoot.innerHTML = `
      <link rel="stylesheet" href="scss/main.css" />

      <div class="app__grid">
        <aside class="sidebar">
          <header class="sidebar__header">
            <div class="sidebar__title-group">
              <h1 class="sidebar__title">EventBuddy</h1>
              <p class="sidebar__subtitle">Planen & Verwalten von Events</p>
            </div>
            <div class="sidebar__actions">
              <button class="button button--primary" id="btn-new-event">+ Event</button>
              <button class="button button--secondary" style="font-size:11px; padding:6px 10px;">+ Teilnehmer</button>
            </div>
          </header>

          <section class="filters">
            <form class="filters__form" id="filter-form">
              <div class="filters__group">
                <label class="filters__label">Event-Status</label>
                <select class="filters__select" name="status">
                  <option value="all">Alle anzeigen</option>
                  <option value="planned">Nur geplante</option>
                  <option value="done">Nur abgeschlossene</option>
                </select>
              </div>

              <div class="filters__group">
                <label class="filters__label">Teilnehmer</label>
                <select class="filters__select" name="participantId" id="filter-participant">
                  <option value="all">alle Teilnehmer</option>
                </select>
              </div>

              <div class="filters__group">
                <label class="filters__label">Nach Tags filtern</label>
                <div id="filter-tags" class="filters__tags-container"></div>
              </div>
            </form>
          </section>

          <div class="event-list">
            <ul class="event-list__items" id="event-items-list"></ul>
          </div>
        </aside>

        <main class="main" id="detail-container"></main>
      </div>

      <div class="modal" id="event-modal">
        <div class="modal__panel">
          <h3 class="modal__title" id="modal-title">Event bearbeiten</h3>

          <form class="event-form" id="event-form">
            <input type="hidden" name="id">

            <div class="event-form__group">
              <label class="event-form__label">Titel</label>
              <input class="event-form__input" type="text" name="title" required placeholder="z.B. Team-Meeting">
            </div>

            <div class="event-form__row">
              <div class="event-form__group">
                <label class="event-form__label">Ort</label>
                <input class="event-form__input" type="text" name="place" required placeholder="Raum A">
              </div>
              <div class="event-form__group">
                <label class="event-form__label">Datum</label>
                <input class="event-form__input" type="datetime-local" name="dateTime" required>
              </div>
            </div>

            <div class="event-form__group">
              <label class="event-form__label">Beschreibung</label>
              <textarea class="event-form__textarea" name="description" rows="3" placeholder="Worum geht es?"></textarea>
            </div>

            <div class="event-form__group">
              <label class="event-form__label">Status</label>
              <select class="event-form__select" name="status">
                <option value="planned">Geplant</option>
                <option value="done">Abgeschlossen</option>
              </select>
            </div>

            <div class="event-form__group">
              <label class="event-form__label">Tags auswählen</label>
              <div id="event-form-tags" class="event-form__tags-container"></div>
            </div>

            <div class="event-form__actions">
              <button type="button" class="button" id="btn-modal-close">Abbrechen</button>
              <button type="submit" class="button button--primary">Speichern</button>
            </div>
          </form>
        </div>
      </div>
    `;
    }

    // Hier werden die "fixen" UI Listener angehängt
    // (Filter-Form change, New Event Button, Modal Close, Formular Submit)
    setupEventListeners() {
        const filterForm = this.$("#filter-form");

        // Wenn sich im Filter irgendwas ändert,  wird alles neu aus dem Formular gelesen
        // und speichern in this.filters.
        this._onFilterChange = () => {
            const formData = new FormData(filterForm);

            // FormData liefert Strings, deshalb casten auf String
            this.filters.status = String(formData.get("status") || "all");
            this.filters.participantId = String(formData.get("participantId") || "all");

            // Tags sind bei Checkboxen ->  holen alle checked raus
            this.filters.tagIds = Array.from(
                filterForm.querySelectorAll('input[name="filterTagIds"]:checked')
            ).map((cb) => String(cb.value));

            // danach einfach neu rendern
            this.update();
        };

        filterForm.addEventListener("change", this._onFilterChange);

        // Button links oben: neues Event anlegen -> Modal mit leerem Formular
        this._onNewEventClick = () => this.showEventModal();
        this.$("#btn-new-event").addEventListener("click", this._onNewEventClick);

        // Modal schließen
        this._onModalCloseClick = () => this.$("#event-modal").classList.remove("modal--visible");
        this.$("#btn-modal-close").addEventListener("click", this._onModalCloseClick);

        // Formular absenden (Speichern)
        // ->  die Daten auslesen,ein Data-Objekt bauen und schicken als CustomEvent raus
        this._onFormSubmit = (e) => {
            e.preventDefault();

            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData);

            // Felder normalisieren

            data.id = String(data.id || "");
            data.title = String(data.title || "");
            data.place = String(data.place || "");
            data.dateTime = String(data.dateTime || "");
            data.description = String(data.description || "");
            data.status = String(data.status || "planned");

            // Tag-Auswahl kommt über Checkboxen mit name="tagIds"
            // formData.getAll gibt ein Array zurück
            data.tagIds = formData.getAll("tagIds").map(String);

            // Wichtig: View speichert nicht direkt
            // -> geben die Daten als Event an den Controller weiter
            this.dispatchEvent(
                new CustomEvent("saveEvent", {
                    detail: data,
                    bubbles: true,
                    composed: true
                })
            );

            // Modal zu
            this.$("#event-modal").classList.remove("modal--visible");
        };

        this.$("#event-form").addEventListener("submit", this._onFormSubmit);
    }

    // Render: Teilnehmer-Select + Tag-Checkboxen (für Filter) neu aufbauen
    renderFilterOptions() {
        const pSelect = this.$("#filter-participant");

        // Teilnehmer-Select zuerst "resetten" und dann alle Teilnehmer aus dem Model rein
        pSelect.innerHTML =
            '<option value="all">Alle Teilnehmer</option>' +
            this.model.participants
                .map((p) => {
                    const pid = String(p.id);
                    // selected damit der aktuelle Filter sichtbar bleibt
                    return `<option value="${pid}" ${this.filters.participantId === pid ? "selected" : ""}>${p.name}</option>`;
                })
                .join("");

        // Tags als "Pills" bzw Checkboxen rendern
        const tagFilterContainer = this.$("#filter-tags");

        tagFilterContainer.innerHTML = this.model.tags
            .map((tag) => {
                const tid = String(tag.id);
                const active = this.filters.tagIds.includes(tid);

                // Input ist hidden, weil ganze Label-Fläche klickbar machen
                // active -> Styling + checked
                return `
          <label class="tag ${active ? "tag--active" : ""}" style="cursor:pointer;">
            <input type="checkbox" name="filterTagIds" value="${tid}" ${active ? "checked" : ""} style="display:none;">
            ${tag.name}
          </label>
        `;
            })
            .join("");
    }

    // Render: Eventliste in der Sidebar
    renderEventList() {
        const list = this.$("#event-items-list");

        // Filterlogik kommt aus dem Model
        const filtered = this.model.getFilteredEvents(this.filters);

        // Liste komplett neu bauen
        list.innerHTML = filtered
            .map((e) => {
                const eid = String(e.id);

                // active state für die UI, damit man sieht was ausgewählt ist
                const isActive = String(this.model.selectedEventId) === eid;

                return `
          <li>
            <button class="event-card ${isActive ? "event-card--active" : ""}" data-id="${eid}">
              <span class="event-card__title">${e.title}</span>
              <div class="event-card__meta">
                <span>${new Date(e.dateTime).toLocaleDateString("de-DE")}</span>
                <span class="badge ${e.status === "planned" ? "badge--planned" : "badge--done"}">${e.status}</span>
              </div>
            </button>
          </li>
        `;
            })
            .join("");

        // Click-Handler: wenn ein Event geklickt wird, schicken nur ein selectEvent raus
        // Der Controller kümmert sich dann darum, dass selectedEventId im Model gesetzt wird
        list.querySelectorAll(".event-card").forEach((btn) => {
            btn.addEventListener("click", () => {
                this.dispatchEvent(
                    new CustomEvent("selectEvent", {
                        detail: String(btn.dataset.id),
                        bubbles: true,
                        composed: true
                    })
                );
            });
        });
    }

    // Render: Detailbereich rechts
    renderDetailView() {
        const container = this.$("#detail-container");

        // holen das ausgewählte Event aus dem Model
        const selectedId = String(this.model.selectedEventId || "");
        const event = this.model.events.find((e) => String(e.id) === selectedId);

        // Falls noch nichts ausgewählt ist
        if (!event) {
            container.innerHTML = `<div style="text-align:center; padding:100px; color:var(--muted);">Event auswählen...</div>`;
            return;
        }

        // Tag IDs im Event (Strings) für Anzeige
        const eventTagIds = (event.tagIds || []).map(String);

        // Detailansicht HTML
        container.innerHTML = `
      <header class="main__header">
        <div class="main__title-group">
          <h2 class="main__title">${event.title}</h2>
          <p class="main__subtitle">${event.place} | ${new Date(event.dateTime).toLocaleString("de-DE")}</p>
        </div>
        <div class="main__actions">
          <button class="button button--secondary" id="btn-edit-event">Bearbeiten</button>
          <button class="button button--danger" id="btn-delete-event">Löschen</button>
        </div>
      </header>

      <div class="event-detail__grid">
        <div class="event-detail__card">
          <h3 class="event-detail__title">Informationen</h3>
          <div class="event-detail__info">
            <p><strong>Status:</strong> <span class="badge ${event.status === "planned" ? "badge--planned" : "badge--done"}">${event.status}</span></p>
            <p style="white-space: pre-wrap;">${event.description || "Keine Beschreibung."}</p>
            <div>
              ${eventTagIds
            .map((tId) => {
                // Tag-Name aus model.tags nachschlagen
                const tag = this.model.tags.find((t) => String(t.id) === String(tId));
                return `<span class="tag">${tag ? tag.name : "..."}</span>`;
            })
            .join("")}
            </div>
          </div>
        </div>

        <div class="event-detail__card">
          <h3 class="event-detail__title">Teilnehmer (${event.assignments.length})</h3>
          <div class="participant-list">
            ${event.assignments
            .map((a) => {
                // Participant Daten aus dem Model holen
                const p = this.model.participants.find(
                    (part) => String(part.id) === String(a.participantId)
                );

                if (!p) return "";

                // Avatar/Name/Mail + Status anzeigen
                return `
                  <div class="participant">
                    <div class="participant__avatar">${p.avatar}</div>
                    <div class="participant__info">
                      <span class="participant__name">${p.name}</span>
                      <span class="participant__mail">${p.email}</span>
                    </div>
                    <span class="participant__status participant__status--${a.status}">
                      ${a.status === "yes" ? "Zugesagt" : a.status === "no" ? "Abgelehnt" : a.status === "maybe" ? "Unentschieden" : a.status}
                    </span>
                  </div>
                `;
            })
            .join("")}
          </div>

          <form class="assign-form" id="assign-form">
            <label class="filters__label">Teilnehmer hinzufügen:</label>
            <div class="assign-form__grid">
              <select class="filters__select" id="assign-p-id" required>
                <option value="">Wählen...</option>
                ${this.model.participants
            .map((p) => `<option value="${String(p.id)}">${p.name}</option>`)
            .join("")}
              </select>
              <select class="filters__select" id="assign-status" required>
                <option value="yes">Zugesagt</option>
                <option value="no">Abgelehnt</option>
                <option value="maybe">Unentschieden</option>
              </select>
              <button class="button button--primary" type="submit">OK</button>
            </div>
          </form>
        </div>
      </div>

      <section id="tag-manager-section" style="margin-top:40px; border-top:1px solid var(--border); padding-top:20px;"></section>
    `;

        // Extra Bereich: Tag-Verwaltung
        this.renderTagManager();

        // Button: Event bearbeiten -> Modal öffnen und Felder befüllen
        container.querySelector("#btn-edit-event").addEventListener("click", () => {
            this.showEventModal(event);
        });

        // Button: Event löschen -> Confirm + CustomEvent raus
        container.querySelector("#btn-delete-event").addEventListener("click", () => {
            if (!confirm("Event wirklich löschen?")) return;

            this.dispatchEvent(
                new CustomEvent("deleteEvent", {
                    detail: String(event.id),
                    bubbles: true,
                    composed: true
                })
            );
        });

        // Teilnehmer zuordnen:
        // lesen values aus den selects und schicken ein CustomEvent raus
        container.querySelector("#assign-form").addEventListener("submit", (e) => {
            e.preventDefault();

            this.dispatchEvent(
                new CustomEvent("assignParticipant", {
                    detail: {
                        eventId: String(event.id),
                        participantId: String(container.querySelector("#assign-p-id").value),
                        status: String(container.querySelector("#assign-status").value)
                    },
                    bubbles: true,
                    composed: true
                })
            );
        });
    }

    // Rendert den Tag Manager Bereich in der Detailansicht
    // (neuen Tag hinzufügen + Tag löschen)
    renderTagManager() {
        const section = this.$("#tag-manager-section");
        if (!section) return;

        // UI für Tag-Übersicht + "Neu"
        section.innerHTML = `
      <h3 class="event-detail__title">Tags verwalten</h3>
      <div style="display:flex; gap:10px; margin-bottom:15px;">
        <input class="event-form__input" type="text" id="new-tag-name" placeholder="Tag Name..." style="flex:1;">
        <button class="button button--secondary" id="btn-add-tag">hinzufügen</button>
      </div>
      <div>
        ${this.model.tags
            .map((t) => {
                const tid = String(t.id);
                return `<div class="tag">${t.name}
              <button class="btn-del-tag" data-id="${tid}" style="background:none; border:none; color:red; cursor:pointer;">&times;</button>
            </div>`;
            })
            .join("")}
      </div>
    `;

        // Neuer Tag:
        // Input auslesen
        // trim, damit keine "leeren" tags durchgehen
        // Event an Controller schicken
        section.querySelector("#btn-add-tag").addEventListener("click", () => {
            const name = String(section.querySelector("#new-tag-name").value || "").trim();
            if (!name) return;

            this.dispatchEvent(
                new CustomEvent("addTag", {
                    detail: name,
                    bubbles: true,
                    composed: true
                })
            );
        });

        // Tag löschen:
        // Confirm in der UI
        // ob der Tag noch benutzt wird liegt dann im Model
        section.querySelectorAll(".btn-del-tag").forEach((btn) => {
            btn.addEventListener("click", () => {
                if (!confirm("Tag wirklich löschen?")) return;

                this.dispatchEvent(
                    new CustomEvent("deleteTag", {
                        detail: String(btn.dataset.id),
                        bubbles: true,
                        composed: true
                    })
                );
            });
        });
    }


    // Modal öffnen:
    // wenn event=null -> neues Event
    // wenn event!=null -> bearbeiten und Felder befüllen
    showEventModal(event = null) {
        const modal = this.$("#event-modal");
        const form = this.$("#event-form");

        // Titel im Modal umschalten (nur UI)
        this.$("#modal-title").innerText = event ? "Event bearbeiten" : "Neues Event";

        // Tag-Checkboxen im Formular jedes Mal neu rendern
        // (weil tags sich ändern können: add/delete)
        this.$("#event-form-tags").innerHTML = this.model.tags
            .map((tag) => {
                const tid = String(tag.id);
                return `
          <label class="event-form__tag-item">
            <input type="checkbox" name="tagIds" value="${tid}">
            <span>${tag.name}</span>
          </label>
        `;
            })
            .join("");

        // Wenn bearbeiten: Checkboxen so setzen, dass die aktuellen TagIds korrekt "checked" sind
        const eventTagIds = (event?.tagIds || []).map(String);
        this.$all('#event-form-tags input[type="checkbox"]').forEach((cb) => {
            cb.checked = event ? eventTagIds.includes(String(cb.value)) : false;
        });

        // Formular füllen oder resetten
        if (event) {
            form.id.value = String(event.id);
            form.title.value = String(event.title || "");
            form.place.value = String(event.place || "");
            form.dateTime.value = String(event.dateTime || "");
            form.description.value = String(event.description || "");
            form.status.value = String(event.status || "planned");
        } else {
            // reset setzt Inputs/Selects/Textareas zurück
            form.reset();
            form.id.value = "";
        }

        // Modal sichtbar machen
        modal.classList.add("modal--visible");
    }
}

// Registrierung des Custom Elements ( sonst kennt der Browser es nicht)
customElements.define("event-buddy-app", EventBuddyApp);
