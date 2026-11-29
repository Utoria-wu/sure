require "test_helper"

class Category::IconMappingTest < ActiveSupport::TestCase
  setup do
    @family = families(:dylan_family)
    @mapping = Category::IconMapping.new(@family)
  end

  test "preview and repeat restore preserve existing categories and transaction references" do
    @mapping.stubs(:check_assets!)
    food = categories(:food_and_drink)
    food.update!(name: "Food", lucide_icon: "utensils")
    links = food.transactions.ids.sort
    assert_predicate links, :present?
    original_color = food.color
    assert_no_difference("Category.count") do
      assert_equal({ create: 93, update: 1, matched: 0 }, @mapping.reconcile)
    end
    assert_equal "utensils", food.reload.lucide_icon
    assert_difference("Category.count", 93) { @mapping.reconcile(apply: true) }
    assert_equal links, food.reload.transactions.ids.sort
    assert_equal original_color, food.color
    assert_equal food, @family.categories.find_by!(name: "Egg").parent
    assert_equal({ create: 0, update: 0, matched: 94 }, @mapping.reconcile(apply: true))
  end

  test "a name conflict rolls back all earlier changes" do
    @mapping.stubs(:check_assets!)
    @family.categories.create!(name: "Printer", color: "#abcdef", lucide_icon: "printer")
    assert_no_difference("Category.count") do
      error = assert_raises(RuntimeError) { @mapping.reconcile(apply: true) }
      assert_match(/different parent/, error.message)
    end
  end

  test "a missing icon pack prevents writes" do
    Category::IcostIconCatalog.stubs(:entries).returns({})
    assert_no_difference("Category.count") do
      error = assert_raises(RuntimeError) { @mapping.reconcile(apply: true) }
      assert_match(/Missing gray line icon/, error.message)
    end
  end
end
