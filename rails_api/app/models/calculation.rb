class Calculation < ApplicationRecord
  validates :expression, :result, :mode, presence: true
end
