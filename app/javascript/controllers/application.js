import { Application } from "@hotwired/stimulus";

const application = Application.start();

// Configure Stimulus development experience
application.debug = false;
window.Stimulus = application;

Turbo.config.forms.confirm = (data) => {
  const confirmDialogController =
    application.getControllerForElementAndIdentifier(
      document.getElementById("confirm-dialog"),
      "confirm-dialog",
    );

  return confirmDialogController.handleConfirm(data);
};

// Transaction rows can contain hundreds of unopened pickers. A button click
// (including keyboard activation) mounts the normal popover on first use.
document.addEventListener("click", (event) => {
  const trigger = event.target.closest?.('button[data-ds--popover-target="button"]');
  const picker = trigger?.closest("[data-deferred-popover]");
  if (picker) picker.setAttribute("data-controller", "DS--popover");
});

export { application };
