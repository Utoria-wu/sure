import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
  static targets = ["search", "overview", "group", "detail", "back", "panel", "results", "empty", "sort"];

  connect() {
    const groupId = new URL(window.location.href).searchParams.get("category_group");
    this.activeGroupId = this.groupTargets.find(group => group.dataset.groupId === groupId)?.dataset.groupId;
    this.filter();
  }

  navigate(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    const previousGroupId = this.activeGroupId;
    const link = event.currentTarget;
    this.activeGroupId = link.dataset.groupId;
    window.history.replaceState(window.history.state, "", link.href);
    this.searchTarget.value = "";
    this.filter();

    const focusTarget = this.activeGroupId
      ? this.backTarget
      : this.groupTargets.find(group => group.dataset.groupId === previousGroupId);
    focusTarget?.focus();
  }

  filter() {
    const query = this.searchTarget.value.trim().toLocaleLowerCase();
    this.overviewTarget.hidden = Boolean(query || this.activeGroupId);
    this.detailTarget.hidden = Boolean(query || !this.activeGroupId);
    this.resultsTarget.hidden = !query && !this.activeGroupId;

    if (this.hasSortTarget) {
      const url = new URL(this.sortTarget.href);
      if (this.activeGroupId) url.searchParams.set("category_group", this.activeGroupId);
      else url.searchParams.delete("category_group");
      this.sortTarget.href = url.href;
      const visibleCount = this.activeGroupId
        ? this.panelTargets.find(panel => panel.dataset.groupId === this.activeGroupId)?.querySelectorAll("[data-category-row]").length - 1
        : this.groupTargets.length;
      this.sortTarget.hidden = Boolean(query) || visibleCount < 2;
    }

    let matchFound = false;
    for (const panel of this.panelTargets) {
      if (!query) {
        panel.hidden = panel.dataset.groupId !== this.activeGroupId;
        if (!panel.hidden) {
          for (const row of panel.querySelectorAll("[data-category-row][hidden]")) row.hidden = false;
        }
        continue;
      }

      const groupMatches = panel.dataset.groupName.toLocaleLowerCase().includes(query);
      const rows = [...panel.querySelectorAll("[data-category-row]")].slice(1);
      let childMatches = false;
      for (const row of rows) {
        row.hidden = !groupMatches && !row.dataset.categoryName.toLocaleLowerCase().includes(query);
        childMatches ||= !row.hidden;
      }
      panel.hidden = !groupMatches && !childMatches;
      matchFound ||= !panel.hidden;
    }
    this.emptyTarget.hidden = !query || matchFound;
  }
}
