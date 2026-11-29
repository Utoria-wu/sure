import { Controller } from "@hotwired/stimulus";
import { createCategory } from "utils/category_create";

export default class extends Controller {
  static targets = [
    "button",
    "menu",
    "search",
    "option",
    "selectionContainer",
    "hiddenInput",
    "createForm",
    "createLabel",
    "createError",
    "emptyMessage",
    "list",
    "choiceRows",
    "group",
    "groupTemplate",
    "groupList",
    "clear",
    "allDirections",
    "createAsSubcategory",
    "parentPicker",
    "parentPickerLabel",
    "parentOption",
    "parentOptionTemplate",
    "parentRows",
  ];

  static values = {
    createUrl: String,
    defaultColor: String,
    disabled: Boolean,
    autoSubmit: Boolean,
    inline: Boolean,
    directions: Object,
    orders: Object,
    createLabel: String,
    createErrorMessage: String,
    locked: Boolean,
    parentPickerLabel: String,
  };

  connect() {
    this.creating = false;
    this.isOpen = false;
    this.activeGroupId = null;
    if (this.inlineValue && !this.disabledValue) {
      this.nature = this.element.closest("form").elements.namedItem("entry[nature]")?.value || "outflow";
      this.directions = this.directionsValue;
      this.applyOrder();
      if (!this.allowsCategory(this.hiddenInputTarget.value)) this.allDirectionsTarget.checked = true;
      this.open(false);
    }
  }

  applyOrder() {
    const ids = this.ordersValue[this.nature];
    if (!ids) return;
    const groups = new Map(this.groupTargets.map(group => [group.dataset.groupId, group]));
    const options = new Map(this.optionTargets.map(option => [option.dataset.categoryId, option]));
    const grid = this.choiceRowsTarget.querySelector('[role="listbox"]');
    // Move known items ahead of any categories created inline since the page loaded.
    for (const id of ids.toReversed()) {
      const group = groups.get(id);
      const option = options.get(id);
      if (group) this.groupListTarget.prepend(group);
      if (option) grid.prepend(option);
    }
  }

  allowsCategory(id) {
    if (!this.inlineValue || this.allDirectionsTarget.checked) return true;
    const direction = this.directions[id];
    return !direction || direction === this.nature;
  }

  switchNature(event) {
    if (!this.inlineValue || event.target.closest("form") !== this.element.closest("form")) return;
    this.nature = event.detail.nature;
    this.applyOrder();
    this.allDirectionsTarget.checked = false;
    this.changeScope();
  }

  changeScope() {
    if (!this.allowsCategory(this.hiddenInputTarget.value)) {
      this.selectOption(this.optionTargets.find((option) => !option.dataset.categoryId));
    }
    this.activeGroupId = null;
    this.filter();
  }

  toggle(event) {
    event.preventDefault();
    if (this.disabledValue) return;

    this.isOpen ? this.close() : this.open();
  }

  open(focusSearch = true) {
    this.isOpen = true;
    if (!this.inlineValue) this.buttonTarget.setAttribute("aria-expanded", "true");
    this.menuTarget.classList.remove("hidden");

    this.searchTarget.value = "";
    const selected = this.optionTargets.find(
      (option) => option.dataset.categoryId === this.hiddenInputTarget.value,
    );
    this.activeGroupId = this.inlineValue ? null : (
      selected?.dataset.categoryParentId || selected?.dataset.categoryId ||
      this.activeGroupId || this.groupTargets[0]?.dataset.groupId
    );
    this.filter();
    this.hideParentPicker();

    if (focusSearch && !this.inlineValue) requestAnimationFrame(() => this.searchTarget.focus());
  }

  close() {
    if (this.inlineValue) return;
    this.isOpen = false;
    this.buttonTarget.setAttribute("aria-expanded", "false");
    this.menuTarget.classList.add("hidden");
  }

  filter() {
    this.clearCreateError();
    // Editing the name returns to the list, so the picker never shows a stale name.
    this.hideParentPicker();

    const rawQuery = this.searchTarget.value.trim();
    const query = rawQuery.toLowerCase();

    let exactMatch = false;
    let anyVisible = false;

    const groupNames = new Map(this.groupTargets.map(
      (group) => [group.dataset.groupId, group.dataset.groupName],
    ));
    const overview = this.inlineValue && !query && !this.activeGroupId;
    if (this.inlineValue) {
      this.groupListTarget.classList.toggle("hidden", !overview);
      this.availableParents = new Set(this.optionTargets
        .filter((option) => option.dataset.categoryParentId && this.allowsCategory(option.dataset.categoryId))
        .map((option) => option.dataset.categoryParentId));
      for (const group of this.groupTargets) {
        const id = group.dataset.groupId;
        const hasChildren = this.availableParents.has(id);
        const available = hasChildren || this.allowsCategory(id);
        group.classList.toggle("hidden", !available);
        group.querySelector("[data-category-branch]")?.classList.toggle("hidden", !hasChildren);
        if (overview && available) anyVisible = true;
      }
      for (const row of this.parentOptionTargets) {
        row.classList.toggle("hidden", !this.availableParents.has(row.dataset.parentId) && !this.allowsCategory(row.dataset.parentId));
      }
    }
    for (const group of this.groupTargets) {
      group.setAttribute("aria-pressed", String(!query && group.dataset.groupId === (this.inlineValue ? this.hiddenInputTarget.value : this.activeGroupId)));
    }

    this.optionTargets.forEach((option) => {
      const name = option.dataset.categoryName.toLowerCase();
      const parentId = option.dataset.categoryParentId;
      const groupId = parentId || option.dataset.categoryId;
      const parentName = groupNames.get(parentId) || "";
      const matches = this.allowsCategory(option.dataset.categoryId) && (query
        ? name.includes(query) || parentName.toLowerCase().includes(query)
        : groupId ? groupId === this.activeGroupId : !this.inlineValue);

      option.classList.toggle("hidden", !matches || (this.inlineValue && !groupId));
      const caption = option.querySelector("[data-category-parent-caption]");
      if (caption) {
        caption.textContent = parentName;
        caption.classList.toggle("hidden", !query || !parentName);
      }
      if (matches) anyVisible = true;

      if (name === query) exactMatch = true;
    });

    const canCreate = !this.lockedValue && rawQuery.length > 0 && !exactMatch;

    this.createFormTarget.classList.toggle("hidden", !canCreate);
    this.createFormTarget.classList.toggle("flex", canCreate);

    if (this.hasEmptyMessageTarget) {
      this.emptyMessageTarget.classList.toggle("hidden", anyVisible || canCreate);
    }

    if (this.hasCreateAsSubcategoryTarget) {
      // Nesting needs at least one top-level category to nest under.
      const canNest = canCreate && this.parentOptionTargets.some((row) => !row.classList.contains("hidden"));
      this.createAsSubcategoryTarget.classList.toggle("hidden", !canNest);
      this.createAsSubcategoryTarget.classList.toggle("flex", canNest);
    }

    this.createLabelTarget.textContent =
      this.createLabelValue.replace("__CATEGORY_NAME__", rawQuery);
    (this.inlineValue ? this.listTarget : this.choiceRowsTarget).scrollTop = 0;
  }

  showGroups() {
    this.searchTarget.value = "";
    const previous = this.activeGroupId;
    this.activeGroupId = null;
    this.filter();
    const group = this.groupTargets.find((group) => group.dataset.groupId === previous);
    if (group) group.focus({ preventScroll: true });
  }

  chooseGroup(event) {
    const id = event.currentTarget.dataset.groupId;
    if (this.inlineValue && !this.availableParents.has(id)) {
      this.optionTargets.find((option) => option.dataset.categoryId === id)?.click();
      return;
    }
    this.activeGroupId = id;
    this.searchTarget.value = "";
    this.filter();
    if (this.inlineValue) this.optionTargets.find((option) => !option.classList.contains("hidden"))?.focus({ preventScroll: true });
  }

  handleSearchKeydown(event) {
    if (event.key !== "Enter") return;

    // The search box sits inside the surrounding form, so Enter must never
    // fall through and submit it.
    event.preventDefault();

    // With the parent picker open, Enter moves into it instead of creating a
    // top-level category.
    if (this.#parentPickerOpen()) {
      this.parentOptionTargets.find((row) => !row.classList.contains("hidden"))?.focus();
      return;
    }

    const query = this.searchTarget.value.trim().toLowerCase();
    if (!query) return;

    const visible = this.optionTargets.filter(
      (option) => !option.classList.contains("hidden"),
    );
    const match =
      visible.find(
        (option) => option.dataset.categoryName.toLowerCase() === query,
      ) ?? visible[0];
    if (!match) return;

    this.selectOption(match);
    this.close();
    if (!this.inlineValue) this.buttonTarget.focus();
    this.submitForm();
  }

  // Escape from anywhere in the menu: leave the parent picker first, then
  // close the menu, keeping focus where the keyboard user can carry on.
  escape(event) {
    event.preventDefault();
    event.stopPropagation();
    if (this.#parentPickerOpen()) {
      this.hideParentPicker(event);
      return;
    }
    if (this.inlineValue) this.showGroups();
    this.close();
    this.buttonTarget.focus({ preventScroll: true });
  }

  clearSelection() {
    this.optionTargets.find((option) => !option.dataset.categoryId)?.click();
    this.buttonTarget.focus({ preventScroll: true });
  }

  selectCategory(event) {
    event.preventDefault();

    const requested = event.currentTarget;
    const option = this.allowsCategory(requested.dataset.categoryId) ? requested :
      this.optionTargets.find((candidate) => !candidate.dataset.categoryId);
    const restoreFocus = this.menuTarget.contains(document.activeElement);
    this.selectOption(option);
    this.close();
    if (restoreFocus && !this.inlineValue) this.buttonTarget.focus();
    this.submitForm();
  }

  selectOption(option) {
    const id = option.dataset.categoryId;

    this.optionTargets.forEach((candidate) => {
      const selected = candidate === option;

      candidate.setAttribute(
        "aria-selected",
        selected ? "true" : "false",
      );

      candidate.classList.toggle("bg-container-inset", selected);

      const checkIcon = candidate.querySelector(".check-icon");
      if (checkIcon) checkIcon.classList.toggle("invisible", !selected);
    });

    this.hiddenInputTarget.value = id;
    if (this.inlineValue) {
      this.clearTarget.classList.toggle("invisible", !id);
      for (const group of this.groupTargets) {
        group.setAttribute("aria-pressed", String(group.dataset.groupId === id));
      }
    }

    const badge = option.querySelector("[data-category-select-badge]");

    this.selectionContainerTarget.innerHTML = "";

    if (badge) {
      const selection = badge.cloneNode(true);
      selection.removeAttribute("hidden");
      this.selectionContainerTarget.appendChild(selection);
    } else {
      this.selectionContainerTarget.textContent =
        this.inlineValue && !id ? "" : option.dataset.categoryDisplayLabel;
    }

    // Dispatched after the display text above is updated, not before --
    // listeners (e.g. the transaction name preview) read the selection
    // text synchronously off this event, so firing early would hand them
    // the previous selection's label.
    this.hiddenInputTarget.dispatchEvent(new Event("change", { bubbles: true }));
  }

  showParentPicker(event) {
    event?.preventDefault();
    if (!this.hasParentPickerTarget) return;

    const name = this.searchTarget.value.trim();
    if (!name) return;

    this.parentPickerLabelTarget.textContent =
      this.parentPickerLabelValue.replace("__CATEGORY_NAME__", name);

    this.listTarget.classList.add("hidden");
    this.parentPickerTarget.classList.remove("hidden");
    this.parentPickerTarget.classList.add("flex");

    // The button that opened the picker is now hidden; move focus into it.
    this.parentOptionTargets.find((row) => !row.classList.contains("hidden"))?.focus();
  }

  // From Back or Escape (an event) focus returns to the search; when filter()
  // or open() reset the picker, focus is left alone.
  hideParentPicker(event) {
    event?.preventDefault();
    if (!this.hasParentPickerTarget) return;

    const wasOpen = this.#parentPickerOpen();
    this.parentPickerTarget.classList.add("hidden");
    this.parentPickerTarget.classList.remove("flex");
    this.listTarget.classList.remove("hidden");

    if (event && wasOpen) this.searchTarget.focus();
  }

  createUnderParent(event) {
    event.preventDefault();
    this.#create(event.currentTarget.dataset.parentId);
  }

  createCategory(event) {
    event?.preventDefault();
    this.#create(null);
  }

  async #create(parentId) {
    if (this.creating || this.lockedValue) return;

    const name = this.searchTarget.value.trim();
    if (!name) return;

    this.creating = true;
    this.#setCreating(true);
    this.clearCreateError();

    try {
      const { category, error } = await createCategory({
        url: this.createUrlValue,
        name,
        color: this.defaultColorValue,
        parentId,
      });

      if (!category) {
        this.hideParentPicker();
        this.showCreateError(error);
        // The row that was clicked is disabled during the request, so focus
        // has fallen to the page, where Escape would close the surrounding
        // dialog. Put it back where the name can be fixed or retried.
        this.searchTarget.focus();
        return;
      }

      // A subcategory goes at the end of its parent's group, not the list.
      const anchor = parentId ? this.#lastOptionInGroup(parentId) : null;
      if (anchor) anchor.insertAdjacentHTML("afterend", category.html);
      else this.choiceRowsTarget.querySelector('[role="listbox"]').insertAdjacentHTML("beforeend", category.html);

      const newOption = this.optionTargets.find(
        (option) => option.dataset.categoryId === String(category.id),
      );

      if (parentId && this.inlineValue && this.directions[parentId]) {
        this.directions[category.id] = this.directions[parentId];
      }
      if (newOption && this.allowsCategory(newOption.dataset.categoryId)) this.selectOption(newOption);
      if (!parentId) {
        this.#addParentOption(category, newOption);
        const group = this.groupTemplateTarget.content.firstElementChild.cloneNode(true);
        group.dataset.groupId = String(category.id);
        group.dataset.groupName = category.name;
        group.querySelector("[data-category-group-label]").textContent = category.name;
        this.groupTemplateTarget.before(group);
      }
      if (parentId && this.inlineValue) {
        this.groupTargets.find((group) => group.dataset.groupId === String(parentId))
          ?.querySelector("[data-category-branch]")?.classList.remove("hidden");
      }
      this.activeGroupId = String(parentId || category.id);

      this.searchTarget.value = "";
      this.filter();
      this.close();
      this.submitForm();
    } finally {
      this.creating = false;
      this.#setCreating(false);
    }
  }

  #parentPickerOpen() {
    return (
      this.hasParentPickerTarget &&
      !this.parentPickerTarget.classList.contains("hidden")
    );
  }

  // Disable every way of creating while a request runs, so a slow POST
  // visibly can't be repeated from the picker either.
  #setCreating(creating) {
    this.createFormTarget.disabled = creating;
    for (const row of this.parentOptionTargets) row.disabled = creating;
  }

  #lastOptionInGroup(parentId) {
    let node = this.optionTargets.find(
      (option) => option.dataset.categoryId === String(parentId),
    );
    while (node?.nextElementSibling?.dataset.categoryParentId === String(parentId)) {
      node = node.nextElementSibling;
    }
    return node;
  }

  // A top-level category created inline can be a parent straight away,
  // without reloading: add it to the parent picker in alphabetical order.
  #addParentOption(category, option) {
    if (!this.hasParentOptionTemplateTarget) return;

    const row =
      this.parentOptionTemplateTarget.content.firstElementChild.cloneNode(true);
    row.dataset.parentId = String(category.id);
    row.dataset.parentName = category.name;

    const badge = option?.querySelector("[data-category-select-badge]");
    const slot = row.querySelector("[data-category-select-parent-badge]");
    if (badge && slot) {
      const parentBadge = badge.cloneNode(true);
      parentBadge.removeAttribute("hidden");
      slot.replaceWith(parentBadge);
    }

    const name = category.name.toLocaleLowerCase();
    const before = this.parentOptionTargets.find(
      (existing) =>
        (existing.dataset.parentName || "").toLocaleLowerCase() > name,
    );
    this.parentRowsTarget.insertBefore(
      row,
      before || this.parentOptionTemplateTarget,
    );
  }

  async submitForm() {
    if (!this.autoSubmitValue) return;

    const form = this.element.closest("form");
    if (form) form.requestSubmit();
  }

  handleOutsideClick(event) {
    if (!this.inlineValue && this.isOpen && !this.element.contains(event.target)) {
      this.close();
    }
  }

  clearCreateError() {
    this.createErrorTarget.textContent = "";
    this.createErrorTarget.classList.add("hidden");
  }

  showCreateError(message) {
    this.createErrorTarget.textContent =
      message || this.createErrorMessageValue;

    this.createErrorTarget.classList.remove("hidden");
  }
}
