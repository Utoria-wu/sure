namespace :category_icons do
  desc "Preview, apply or verify the iCost Linear mapping for FAMILY_ID (default: preview)"
  task restore: :environment do
    mode = ENV.fetch("MODE", "preview")
    abort "Use MODE=preview, apply or verify" unless %w[preview apply verify].include?(mode)
    family = Family.find(ENV.fetch("FAMILY_ID"))
    counts = Category::IconMapping.new(family).reconcile(apply: mode == "apply")
    puts "#{mode}: create=#{counts[:create]} update=#{counts[:update]} matched=#{counts[:matched]}"
    abort "Category icons differ from the mapping" if mode == "verify" && counts[:create] + counts[:update] > 0
  end
end
