import EventBuddyModel from "./model/model.js";
import "./views/event-buddy-app.js";
import EventBuddyController from "./controller.js";

window.addEventListener("DOMContentLoaded", async () => {
    const model = new EventBuddyModel();
    const view = document.getElementById("app-root");

    const controller = new EventBuddyController(model, view);
    await controller.init();
});
