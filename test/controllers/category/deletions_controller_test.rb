require "test_helper"

class Category::DeletionsControllerTest < ActionDispatch::IntegrationTest
  setup do
    sign_in users(:family_admin)
    @category = categories(:food_and_drink)
    ensure_tailwind_build
  end

  test "shows a warning with no delete form for a used category" do
    get new_category_deletion_url(@category)

    assert_response :success
    assert_select "turbo-frame#modal", text: /has transactions and cannot be deleted/
    assert_select "turbo-frame#modal form", count: 0
  end

  test "blocks posts with or without a replacement for a used category" do
    transaction = transactions(:one)

    [ {}, { replacement_category_id: categories(:income).id } ].each do |params|
      assert_no_difference "Category.count" do
        post category_deletions_url(@category), params: params
      end
      assert_redirected_to categories_url
      assert_match(/has transactions and cannot be deleted/, flash[:alert])
      assert_equal @category, transaction.reload.category
    end
  end

  test "an unused category can still be deleted" do
    empty = @category.family.categories.create!(name: "Empty", color: Category::COLORS.first, lucide_icon: "shapes")
    assert_difference "Category.count", -1 do
      post category_deletions_url(empty)
    end
    assert_redirected_to transactions_url
  end
end
