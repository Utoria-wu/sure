class InstitutionIcon
  ROOT = Rails.root.join("public/icost-account-icons")
  CATALOG = ROOT.join("catalog-v2.json")
  AVATARS = ROOT.join("avatar-urls.json")
  RECORDS = (CATALOG.file? ? JSON.parse(CATALOG.read) : []).freeze
  BY_ID = RECORDS.index_by { |icon| icon.fetch("id") }.freeze
  AVATAR_URLS = (AVATARS.file? ? JSON.parse(AVATARS.read) : {}).freeze
  BY_NAME = RECORDS.flat_map { |icon|
    [icon.fetch("name"), *icon.fetch("aliases")].map { |name| [name.strip.downcase, icon] }
  }.to_h.freeze

  def self.match(*names)
    names.each do |name|
      icon = BY_NAME[name.to_s.strip.downcase]
      return icon if icon
    end
    nil
  end

  def self.url(icon)
    "/icost-account-icons/#{filename(icon)}"
  end

  def self.filename(icon)
    icon.fetch("display_file") { "#{icon.fetch('id')}.webp" }
  end

  def self.avatar_url(url)
    AVATAR_URLS.fetch(url, url)
  end
end
