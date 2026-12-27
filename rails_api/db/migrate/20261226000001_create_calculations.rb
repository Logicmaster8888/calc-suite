class CreateCalculations < ActiveRecord::Migration[8.1]
  def change
    create_table :calculations do |t|
      t.string :expression, null: false
      t.string :result, null: false
      t.string :mode, null: false, default: "standard"
      t.timestamps
    end
  end
end
