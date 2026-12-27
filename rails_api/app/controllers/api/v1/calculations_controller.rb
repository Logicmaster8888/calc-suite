module Api
  module V1
    class CalculationsController < ApplicationController
      def index
        render json: Calculation.order(created_at: :desc).limit(50)
      end

      def create
        calc = Calculation.new(calc_params)
        if calc.save
          render json: calc, status: :created
        else
          render json: { errors: calc.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def destroy
        Calculation.find(params[:id]).destroy!
        head :no_content
      end

      private

      def calc_params
        params.require(:calculation).permit(:expression, :result, :mode)
      end
    end
  end
end
