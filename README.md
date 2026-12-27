# Calc Suite

Multi-mode calculator stack with:
- **Frontend (`frontend/`):** HTML, CSS, vanilla JS (Standard, Scientific, API Eval, Finance tabs, clickable history buttons)
- **Python Engine (`py_engine/`):** FastAPI AST-safe evaluator + `Decimal` finance endpoints (`/finance/npv`, `/finance/cac-payback`)
- **Rails API (`rails_api/`):** Rails 8.1 API-only persistence layer (`/api/v1/calculations`)
