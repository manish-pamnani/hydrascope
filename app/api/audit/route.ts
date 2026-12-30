import { analyzeNextJsBottlenecks } from "@/lib/analyzer";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { url, strategy = "mobile" } = await req.json();

    if (!url || !/^https?:\/\//i.test(url)) {
      return NextResponse.json(
        { error: "Please enter a Valid URL starting with http:// or https://" },
        { status: 400 },
      );
    }

    const validStrategy = strategy === "desktop" ? "desktop" : "mobile";
    const apiKey = process.env.PAGESPEED_API_KEY
      ? `&key=${process.env.PAGESPEED_API_KEY}`
      : "";

    const endpoint = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=${validStrategy}&category=performance${apiKey}`;

    const res = await fetch(endpoint, { cache: "no-store" });

    if (!res.ok) {
      const errBody = await res.text();
      return NextResponse.json(
        {
          error: `PageSpeed API error (${res.status}). Try again or check the URL.`,
          details: errBody,
        },
        { status: 502 },
      );
    }

    const data = await res.json();
    const summary = analyzeNextJsBottlenecks(url, validStrategy, data);

    return NextResponse.json(summary);
  } catch {
    return NextResponse.json(
      { error: "Unexpected server error while running the audit." },
      { status: 500 },
    );
  }
}
