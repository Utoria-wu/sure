require "test_helper"

class Assistant::Function::DeleteCategoryTest < ActiveSupport::TestCase
  setup do
    @user = users(:family_admin)
    @family = @user.family
    @category = categories(:food_and_drink)
    @fn = Assistant::Function::DeleteCategory.new(@user)
  end

  test "rejects deletion when the category has transactions" do
    transaction = transactions(:one)
    assert_equal @category, transaction.category

    result = @fn.call("id" => @category.id)

    assert_equal "category_in_use", result[:error]
    assert Category.exists?(@category.id)
    assert_equal @category, transaction.reload.category
  end

  test "does not implicitly merge transactions into a replacement" do
    transaction = transactions(:one)
    replacement = categories(:income)

    result = @fn.call("id" => @category.id, "replacement_id" => replacement.id)

    assert_equal "category_in_use", result[:error]
    assert_equal @category, transaction.reload.category
  end

  test "promotes subcategories of a deleted parent to top-level" do
    parent = @family.categories.create!(name: "Empty parent", color: Category::COLORS.first, lucide_icon: "shapes")
    sub = @family.categories.create!(name: "Empty child", color: parent.color, lucide_icon: "shapes", parent: parent)

    assert @fn.call("id" => parent.id)[:success]

    assert_nil sub.reload.parent_id
  end

  test "soft error when category not found" do
    result = @fn.call("id" => "00000000-0000-0000-0000-000000000000")

    assert_equal false, result[:success]
    assert_equal "not_found", result[:error]
  end

  test "blank replacement_id is rejected instead of uncategorizing" do
    [ "", "   " ].each do |blank|
      result = @fn.call("id" => @category.id, "replacement_id" => blank)

      assert_equal "replacement_not_found", result[:error]
    end
    assert Category.exists?(@category.id)
    assert_equal @category, transactions(:one).reload.category
  end

  test "null replacement_id still blocks deletion for a used category" do
    result = @fn.call("id" => @category.id, "replacement_id" => nil)

    assert_equal "category_in_use", result[:error]
    assert Category.exists?(@category.id)
    assert_equal @category, transactions(:one).reload.category
  end

  test "soft error when replacement is the category itself" do
    result = @fn.call("id" => @category.id, "replacement_id" => @category.id)

    assert_equal "invalid_replacement", result[:error]
    assert Category.exists?(@category.id)
  end

  test "cannot delete or replace with a category from another family" do
    other_family = Family.create!(name: "Other", currency: "USD", locale: "en", country: "US", timezone: "UTC")
    other_cat = other_family.categories.create!(name: "Foreign", color: "#e99537", lucide_icon: "shapes")

    assert_equal "not_found", @fn.call("id" => other_cat.id)[:error]
    assert_equal "replacement_not_found", @fn.call("id" => @category.id, "replacement_id" => other_cat.id)[:error]
    assert Category.exists?(other_cat.id)
    assert Category.exists?(@category.id)
  end
end
