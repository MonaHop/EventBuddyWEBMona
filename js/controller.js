// Controller verbindet View und Model
// View schickt CustomEvents (saveEvent, deleteEvent, selectEvent usw....)
// und der Controller reagiert drauf und ruft dann die passenden Model-Methoden auf.
// Die View ändert das Model also nicht direkt.

export default class EventBuddyController {
    constructor(model, view) {
        // Referenzen merken, damit wir überall drauf zugreifen können
        this.model = model;
        this.view = view;

        // ----------------------------------------------------------
        // EVENT SPEICHERN (bei neu oder bearbeiten)
        // ----------------------------------------------------------
        // Kommt aus der View wenn man im Modal auf "Speichern" klickt
        // detail enthält die Formulardaten#

        this.view.addEventListener("saveEvent", (e) => {
            const data = e.detail;

            // Wenn id vorhanden ist -> bearbeiten
            // Wenn id leer ist -> neues Event anlegen
            if (data.id) {
                const id = data.id;
                this.model.updateEvent(id, data);
            } else {
                // beim neuen Event keine id aus dem Formular
                delete data.id;

                this.model.addEvent(data);
            }
        });

        // ----------------------------------------------------------
        // EVENT AUSWÄHLEN (Klick in Sidebar Liste)
        // ----------------------------------------------------------
        // View schickt nur die id raus, Controller setzt es im Model
        // Model sendet danach dataChanged -> View rendert neu -> Detailansicht zeigt das Event

        this.view.addEventListener("selectEvent", (e) => {
            this.model.setSelectedEventId(String(e.detail));
        });

        // ----------------------------------------------------------
        // EVENT LÖSCHEN
        // ----------------------------------------------------------
        // Confirm passiert in der View, hier löschen wir wirklich im Model

        this.view.addEventListener("deleteEvent", (e) => {
            this.model.deleteEvent(String(e.detail));
        });

        // ----------------------------------------------------------
        // TAG HINZUFÜGEN
        // ----------------------------------------------------------
        // Kommt aus dem Tag-Manager unten

        this.view.addEventListener("addTag", (e) => {
            this.model.addTag(String(e.detail));
        });

        // ----------------------------------------------------------
        // TAG LÖSCHEN
        // ----------------------------------------------------------
        // View macht confirm, Model macht dann den "isUsed" check
        // wenn der Tag noch verwendet wird wirft das Model einen Error -> der wird hier dann abgefangen

        this.view.addEventListener("deleteTag", (e) => {
            try {
                this.model.deleteTag(String(e.detail));
            } catch (err) {
                //damit man weiß warum es nicht geht
                alert(err.message);
            }
        });

        // ----------------------------------------------------------
        // TEILNEHMER ZUORDNEN / STATUS ÄNDERN
        // ----------------------------------------------------------
        // Kommt aus dem Formular in der Detailansicht

        this.view.addEventListener("assignParticipant", (e) => {
            const { eventId, participantId, status } = e.detail;

            this.model.assignParticipant(
                String(eventId),
                String(participantId),
                String(status)
            );
        });
    }

    // init wird nach dem Erstellen vom Controller aufgerufen
    // lädt erst die Teilnehmer und danach wird die App sichtbar geschalten

    async init() {
        // Teilnehmer laden (async)
        await this.model.loadParticipants();

        // "Loading..." weg, App anzeigen
        document.getElementById("loading").classList.add("hidden");
        this.view.classList.remove("hidden");

        // View bekommt das Model und hängt den dataChanged Listener dran
        // danach rendert die View alles selbst
        this.view.setModel(this.model);
    }
}
