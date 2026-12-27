import ast
import math
import operator as op
from decimal import Decimal, ROUND_HALF_UP
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="Calc Engine")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

OPS = {
    ast.Add: op.add,
    ast.Sub: op.sub,
    ast.Mult: op.mul,
    ast.Div: op.truediv,
    ast.Pow: op.pow,
    ast.Mod: op.mod,
    ast.USub: op.neg,
}

FUNCS = {
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "sqrt": math.sqrt,
    "log": math.log10,
    "ln": math.log,
}


class EvalRequest(BaseModel):
    expression: str


class NpvRequest(BaseModel):
    rate: Decimal = Field(..., description="Discount rate per period, e.g. 0.10 for 10%")
    cash_flows: list[Decimal] = Field(..., min_length=1)
    initial_investment: Decimal = Decimal("0")


class CacPaybackRequest(BaseModel):
    cac: Decimal = Field(..., gt=0)
    monthly_arpa: Decimal = Field(..., gt=0)
    gross_margin: Decimal = Field(..., gt=0, le=1, description="Decimal e.g. 0.80 for 80%")


def q2(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def safe_eval(node):
    if isinstance(node, ast.Expression):
        return safe_eval(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return node.value
    if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
        return OPS[type(node.op)](safe_eval(node.operand))
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        return OPS[type(node.op)](safe_eval(node.left), safe_eval(node.right))
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in FUNCS:
        args = [safe_eval(a) for a in node.args]
        return FUNCS[node.func.id](*args)
    raise ValueError("Unsupported expression")


@app.post("/eval")
def evaluate(req: EvalRequest):
    try:
        tree = ast.parse(req.expression, mode="eval")
        return {"result": safe_eval(tree)}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/finance/npv")
def calc_npv(req: NpvRequest):
    one_plus_r = Decimal("1") + req.rate
    if one_plus_r <= 0:
        raise HTTPException(status_code=400, detail="Discount rate must keep (1 + rate) > 0")

    pv_flows = Decimal("0")
    for period, cf in enumerate(req.cash_flows, start=1):
        pv_flows += cf / (one_plus_r ** period)

    npv = pv_flows - req.initial_investment
    return {"npv": str(q2(npv)), "raw_npv": str(npv)}


@app.post("/finance/cac-payback")
def calc_cac_payback(req: CacPaybackRequest):
    monthly_gp = req.monthly_arpa * req.gross_margin
    months = req.cac / monthly_gp
    return {
        "payback_months": str(q2(months)),
        "monthly_gross_profit": str(q2(monthly_gp)),
    }
