import { Controller } from "@hotwired/stimulus";

export default class extends Controller {
  static targets = [
    "catalog",
    "value",
    "input",
    "groupButton",
    "list",
    "choices",
    "emptyMessage",
    "sectionTemplate",
    "tileTemplate",
  ];

  static values = { group: String, selectedGroup: String };

  connect() {
    this.details = this.element.closest("details");
    this.details.addEventListener("toggle", this.handleToggle);
    if (this.details.open) this.handleToggle();
  }

  disconnect() {
    this.details.removeEventListener("toggle", this.handleToggle);
  }

  handleToggle = () => {
    if (!this.details.open) {
      this.inputTarget.value = "";
      return;
    }

    this.groups ??= JSON.parse(this.catalogTarget.textContent).map(([key, label, icons]) => ({
      key,
      label,
      icons: icons.map(([id, name, keywords, src]) => ({
        id,
        name,
        src,
        search: this.normalize([id, id.replaceAll("-", " "), name, keywords, label].join(" ")),
      })),
    }));
    this.renderChoices();
    this.inputTarget.focus();
  };

  showGroup(event) {
    this.groupValue = event.currentTarget.dataset.pickerGroup;
    this.inputTarget.value = "";
    this.renderChoices();
  }

  renderChoices() {
    if (!this.groups) return;

    const rawQuery = this.inputTarget.value;
    const query = this.normalize(rawQuery);
    const activeGroup = rawQuery ? "" : this.groupValue;
    const fragment = document.createDocumentFragment();

    for (const group of this.groups) {
      if (activeGroup && group.key !== activeGroup) continue;

      const icons = rawQuery
        ? group.icons.filter((icon) => query && icon.search.includes(query))
        : group.icons;
      if (icons.length === 0) continue;

      const section = this.sectionTemplateTarget.content.cloneNode(true);
      section.querySelector("h5").textContent = group.label;
      const grid = section.querySelector(".grid");
      for (const icon of icons) {
        const tile = this.tileTemplateTarget.content.cloneNode(true);
        tile.querySelector("label").title = icon.name;
        const radio = tile.querySelector("input");
        radio.value = icon.id;
        radio.dataset.pickerGroup = group.key;
        radio.checked = icon.id === this.valueTarget.value && group.key === this.selectedGroupValue;
        tile.querySelector("img").src = icon.src;
        tile.querySelector("span").textContent = icon.name;
        grid.append(tile);
      }
      fragment.append(section);
    }

    this.emptyMessageTarget.hidden = fragment.childElementCount > 0;
    this.choicesTarget.replaceChildren(fragment);
    for (const button of this.groupButtonTargets) {
      button.setAttribute("aria-pressed", button.dataset.pickerGroup === activeGroup);
    }
    this.listTarget.scrollTop = 0;
  }

  choose(event) {
    const radio = event.currentTarget;
    this.valueTarget.value = radio.value;
    this.selectedGroupValue = radio.dataset.pickerGroup;
  }

  normalize(value) {
    return value.normalize("NFD").replace(/\p{Mark}/gu, "").replaceAll("_", " ").toLowerCase();
  }
}
