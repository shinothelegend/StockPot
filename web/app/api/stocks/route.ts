import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";

// The Tokenized Stocks API sends no CORS headers, so the browser reads it through this route. Nothing is stored:
// the response is trimmed and cached for a minute.
export const dynamic = "force-dynamic";

const API = "https://api.coinbase.com/v1/tokenized-stocks";

type ApiToken = {
  contract_address: string;
  symbol: string;
  name: string;
  decimals: number;
  icon_url?: string;
  isin?: string;
  multiplier?: number;
  nav_price?: number | string;
  nav_price_updated_at?: string;
};

async function loadStocks() {
  const tokens: ApiToken[] = [];
  let pageToken: string | undefined;
  do {
    const url = new URL(API);
    url.searchParams.set("page_size", "500");
    if (pageToken) url.searchParams.set("page_token", pageToken);
    // The raw response is too large for Next's fetch cache; the trimmed result below is cached instead.
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Tokenized Stocks API returned ${res.status}`);
    const body = (await res.json()) as { tokens: ApiToken[]; next_page_token?: string };
    tokens.push(...body.tokens);
    pageToken = body.next_page_token || undefined;
  } while (pageToken);

  return tokens.map((t) => {
    const nav = Number(t.nav_price);
    return {
      address: t.contract_address,
      symbol: t.symbol,
      name: t.name,
      decimals: t.decimals,
      icon: t.icon_url ?? null,
      isin: t.isin ?? null,
      multiplier: t.multiplier ?? 1,
      // A missing or zero NAV is not a price.
      navPrice: Number.isFinite(nav) && nav > 0 ? nav : null,
      navUpdatedAt: t.nav_price_updated_at ?? null,
    };
  });
}

const cachedStocks = unstable_cache(loadStocks, ["tokenized-stocks"], { revalidate: 60 });

export async function GET() {
  try {
    return NextResponse.json({ stocks: await cachedStocks() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not reach the Tokenized Stocks API" },
      { status: 502 },
    );
  }
}
