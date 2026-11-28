import { Controller } from "@hotwired/stimulus"

let catalogRequest
function catalog() {
  catalogRequest ||= fetch("/icost-account-icons/catalog-v2.json").then(response => {
    if (!response.ok) throw new Error("Icon catalog unavailable")
    return response.json()
  }).catch(error => {
    catalogRequest = null
    throw error
  })
  return catalogRequest
}

export default class extends Controller {
  static targets = ["grid", "search", "preview", "label", "choice", "empty", "more", "error"]

  connect() {
    this.activeGroup = "fund"
    if (this.element.open) this.open()
  }

  async open() {
    if (!this.element.open || this.icons) return
    this.errorTarget.hidden = true
    try {
      this.icons = await catalog()
      if (this.element.isConnected) this.filter()
    } catch {
      if (this.element.isConnected) this.errorTarget.hidden = false
    }
  }

  preventSubmit(event) { event.preventDefault() }

  group(event) {
    this.activeGroup = event.currentTarget.dataset.group
    this.searchTarget.value = ""
    this.filter()
  }

  filter() {
    if (!this.icons) return
    const query = this.searchTarget.value.trim().toLowerCase()
    const groupKey = text => text.toLowerCase().replace(/s$/, "")
    const groupButtons = [...this.element.querySelectorAll("[data-group]")]
    const searchedGroup = query && groupButtons.find(button =>
      [button.dataset.groupEn, button.dataset.groupZh].some(label => groupKey(label) === groupKey(query))
    )?.dataset.group
    groupButtons.forEach(button => {
      button.setAttribute("aria-pressed", String(!query && button.dataset.group === this.activeGroup))
    })
    this.results = this.icons.filter(icon => query
      ? (searchedGroup ? icon.group === searchedGroup :
          [icon.name, icon.english || "", ...icon.aliases].some(name => name.toLowerCase().includes(query)))
      : icon.group === this.activeGroup)
    this.gridTarget.replaceChildren()
    this.gridTarget.parentElement.scrollTop = 0
    this.offset = 0
    this.emptyTarget.hidden = this.results.length > 0
    this.more()
  }

  more() {
    const batch = this.results.slice(this.offset, this.offset + 36)
    for (const icon of batch) {
      const button = document.createElement("button")
      button.type = "button"
      button.className = "flex flex-col items-center gap-1 rounded-lg p-2 text-center text-xs text-primary hover:bg-surface-hover"
      const image = document.createElement("img")
      image.src = "/icost-account-icons/" + (icon.display_file || icon.id + ".webp")
      image.alt = ""
      image.width = image.height = 36
      image.loading = "lazy"
      image.className = "object-contain"
      const label = document.createElement("span")
      label.textContent = icon.name
      button.append(image, label)
      button.addEventListener("click", () => this.choose(icon.id, icon.name, image.src))
      this.gridTarget.append(button)
    }
    this.offset += batch.length
    this.moreTarget.hidden = this.offset >= this.results.length
  }

  reset(event) {
    this.choose("auto", event.currentTarget.dataset.label, null)
  }

  choose(key, name, url) {
    this.choiceTarget.value = key
    this.labelTarget.textContent = name
    if (url) this.previewTarget.src = url
    this.previewTarget.hidden = !url
    this.element.open = false
    this.element.querySelector("summary").focus()
  }
}
