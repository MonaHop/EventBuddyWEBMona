// Das Model hält alle Daten (Events, Tags, Teilnehmer) und bietet Methoden
// um diese Daten zu ändern.
// Wenn sich etwas ändert, feuert das Model ein "dataChanged" Event.
// View hört darauf und rendert neu

import EventItem from "./event.js";
import Participant from "./participant.js";
import Tag from "./tag.js";

export default class EventBuddyModel extends EventTarget {
    constructor() {
        super();

        this.tags = [
            new Tag({ id: "t1", name: "Pilates" }),
            new Tag({ id: "t2", name: "Party" }),
            new Tag({ id: "t3", name: "Run-Club" })
        ];

        this.events = [
            new EventItem({
                id: "e1",
                title: "1. Run-Club Hagenberg",
                dateTime: "2026-01-10T18:30",
                place: "FH Hagenberg",
                description: "der erste running club in hagenberg startet bald",
                status: "planned",
                tagIds: ["t2", "t3"],
                assignments: []
            })
        ];

        // Teilnehmer async laden (damit es mehr nach echter App wirkt)
        // Darum ist es am Anfang leer
        this.participants = [];

        // Welches Event gerade in der Detailansicht angezeigt wird
        // (View nimmt sich das später aus selectedEventId)
        this.selectedEventId = "e1";
    }

    // Teilnehmer laden (hier nur simuliert mit setTimeout)
    // In echt wäre wahrscheinlich eine Datenbank im Hintergrund
    async loadParticipants() {
        return new Promise((resolve) => {
            setTimeout(() => {
                // Teilnehmer als Participant-Instanzen anlegen
                this.participants = [
                    new Participant({ id: "p1", name: "Chiara Brandstetter", email: "chiara.b@example.com", avatar: "CB" }),
                    new Participant({ id: "p2", name: "Laura Dolzer", email: "laura.d@example.com", avatar: "LD" }),
                    new Participant({ id: "p3", name: "Eva Hauer", email: "eva.h@example.com", avatar: "EH" }),
                    new Participant({ id: "p4", name: "Dorothea Indra", email: "dorothea.i@example.com", avatar: "DI" }),
                    new Participant({ id: "p5", name: "Mona Hopfinger", email: "mona.h@example.com", avatar: "MH" })
                ];

                // Demo-Daten: beim ersten Event 2 Teilnehmer automatisch dabei
                // assignments sind hier simple Objekte (participantId + status)
                this.events[0].assignments = [
                    { participantId: "p1", status: "yes" },
                    { participantId: "p2", status: "maybe" }
                ];

                // Sobald Daten da sind -> View soll neu
                this.notify("dataChanged");

                resolve();
            }, 500);
        });
    }

    // ----------------------------------------------------------
    // EVENTS
    // ----------------------------------------------------------

    // Neues Event anlegen
    // eventData kommt aus View (Formular)

    addEvent(eventData) {

        const newEvent = new EventItem({
            id: crypto.randomUUID(), //Erzeugt eine eindeutige ID (von Chat GPT)
            assignments: [], //ein neues Event hat noch keine Teilnehmer
            tagIds: [], //Falls im Formular keine Tags ausgewählt wurden
            ...eventData // spread (...) = alle Properties aus eventData hier einfügen
            // // praktisch für Form-Daten
            // // wichtig: steht am Ende damit z.B. tagIds nicht überschrieben werden (auch aus Chat GPT)
        });

        // Ins Array pushen
        this.events.push(newEvent);

        // Neues Event direkt auswählen, damit rechts die Detailansicht passt
        this.selectedEventId = newEvent.id;

        // View informieren
        this.notify("dataChanged");
    }

    // Event bearbeiten (update)
    // id sagt welches Event, data enthält die Felder die überschrieben werden sollen

    updateEvent(id, data) {
        const idx = this.events.findIndex((e) => e.id === id);

        // Wenn id nicht gefunden wird, passiert nix
        if (idx !== -1) {
            // Wir erstellen wieder ein EventItem daraus, damit wir bei der Klasse bleiben
            // id überschreiben wir bewusst nochmal fix, damit es nicht aus Versehen geändert wird
            this.events[idx] = new EventItem({
                ...this.events[idx],
                ...data,
                id
                // Event neu als EventItem
                // alte Werte bleiben, neue aus data überschreiben sie
                // id bewusst am Ende, damit sie fix gleich bleibt
            });

            this.notify("dataChanged");
        }
    }

    // Event löschen

    deleteEvent(id) {
        // aus Array rausfiltern
        this.events = this.events.filter((e) => e.id !== id);

        // Wenn gerade das gelöschte Event ausgewählt war
        // dann auf erstes Event springen (oder null wenn nichts mehr da ist)
        if (this.selectedEventId === id) {
            this.selectedEventId = this.events[0]?.id || null;
        }

        this.notify("dataChanged");
    }

    // Auswahl setzen (wird genutzt wenn man links ein Event anklickt)
    // macht auch direkt notify, weil UI sofort reagieren soll
    setSelectedEventId(id) {
        this.selectedEventId = String(id);
        this.notify("dataChanged");
    }

    //----------------------------------------------------------
    // TAGS
    // ----------------------------------------------------------

    // Neuen Tag anlegen
    addTag(name) {

        this.tags.push(
            new Tag({
                id: crypto.randomUUID(), //gleich wie bei Event, eindeutige iD erzeugen (aus Chat GPT)
                name
            })
        );

        this.notify("dataChanged");
    }

    // Tag löschen
    deleteTag(id) {
        // Sicherheitscheck: ein Tag darf nicht gelöscht werden wenn es noch irgendwo verwendet wird
        // (sonst wären im Event tagIds drin die auf nichts mehr zeigen)
        const isUsed = this.events.some((e) => e.tagIds.includes(id));
        if (isUsed) throw new Error("Tag wird noch verwendet!");

        this.tags = this.tags.filter((t) => t.id !== id);

        this.notify("dataChanged");
    }

    // ----------------------------------------------------------
    // TEILNEHMER / ASSIGNMENTS
    // ----------------------------------------------------------

    // Teilnehmer einem Event zuordnen oder Status ändern
    assignParticipant(eventId, participantId, status) {
        const event = this.events.find((e) => e.id === eventId);
        if (!event) return;

        // wenn der Teilnehmer schon zugeordnet ist -> nur status updaten
        const existing = event.assignments.find((a) => a.participantId === participantId);

        if (existing) {
            existing.status = status;
        } else {
            // sonst neu hinzufügen
            event.assignments.push({ participantId, status });
        }

        this.notify("dataChanged");
    }

    // ----------------------------------------------------------
    // FILTER
    // ----------------------------------------------------------

    // Liefert Events passend zu den Filterwerten (Status, Teilnehmer, Tags)
    // Die View ruft das auf, damit sie die Sidebar-Liste bauen kann, mit Hilfe von CHat GPT erstellt
    getFilteredEvents(filters = {}) {
        return this.events.filter((e) => {
            // Status Filter
            if (filters.status && filters.status !== "all" && e.status !== filters.status) return false;

            // Teilnehmer Filter: Event muss mindestens ein Assignment mit dieser participantId haben
            if (
                filters.participantId &&
                filters.participantId !== "all" &&
                !e.assignments.some((a) => a.participantId === filters.participantId)
            ) return false;

            // Tag Filter: alle ausgewählten tags müssen im Event vorkommen (every)
            if (filters.tagIds?.length > 0 && !filters.tagIds.every((tId) => e.tagIds.includes(tId))) return false;

            return true;
        });
    }

    // Hilfs-Funktion: feuert ein CustomEvent am Model
    // View hört z.B. auf "dataChanged"
    notify(type) {
        this.dispatchEvent(new CustomEvent(type));
    }
}
