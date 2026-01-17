
export default class EventItem {
    constructor({ id, title, dateTime, place, description, status, tagIds = [], assignments = [] }) {
        this.id = id;
        this.title = title;
        this.dateTime = dateTime;
        this.place = place;
        this.description = description;
        this.status = status;
        this.tagIds = tagIds;
        this.assignments = assignments;
    }
}
