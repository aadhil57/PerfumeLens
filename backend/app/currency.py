from __future__ import annotations

# Supported ISO 4217 currencies for multi-retailer comparison.
# We NEVER silently invent live FX rates; native prices are always preserved verbatim.
SUPPORTED_CURRENCIES: dict[str, dict[str, str]] = {
    "AED": {"symbol": "AED", "name": "UAE Dirham"},
    "USD": {"symbol": "$", "name": "US Dollar"},
    "EUR": {"symbol": "€", "name": "Euro"},
    "GBP": {"symbol": "£", "name": "British Pound"},
    "SAR": {"symbol": "SAR", "name": "Saudi Riyal"},
    "INR": {"symbol": "₹", "name": "Indian Rupee"},
    "QAR": {"symbol": "QAR", "name": "Qatari Riyal"},
    "KWD": {"symbol": "KWD", "name": "Kuwaiti Dinar"},
}


def normalize_currency(code: str | None, default: str = "AED") -> str:
    cleaned = (code or default).strip().upper()
    return cleaned if cleaned in SUPPORTED_CURRENCIES else cleaned or default


def format_offer_timing(start_at: object | None, end_at: object | None) -> str:
    """Display 'Not announced' whenever published discount timings are unavailable."""
    if not start_at and not end_at:
        return "Not announced"
    start_str = start_at.isoformat() if hasattr(start_at, "isoformat") else str(start_at) if start_at else "Not announced"
    end_str = end_at.isoformat() if hasattr(end_at, "isoformat") else str(end_at) if end_at else "Not announced"
    return f"{start_str} → {end_str}"
