import { NextRequest, NextResponse } from "next/server";

type ImageProvider = "unsplash" | "pexels";

type ImageSearchResult = {
  url: string;
  provider: ImageProvider;
  attribution?: string;
};

async function searchUnsplash(
  query: string,
  accessKey: string,
): Promise<ImageSearchResult | null> {
  const url = new URL("https://api.unsplash.com/search/photos");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "1");
  url.searchParams.set("orientation", "landscape");

  const response = await fetch(url, {
    headers: { Authorization: `Client-ID ${accessKey}` },
    next: { revalidate: 86400 },
  });

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as {
    results?: Array<{
      urls?: { regular?: string };
      user?: { name?: string };
    }>;
  };

  const photo = data.results?.[0];
  if (!photo?.urls?.regular) {
    return null;
  }

  return {
    url: photo.urls.regular,
    provider: "unsplash",
    attribution: photo.user?.name
      ? `Photo by ${photo.user.name} on Unsplash`
      : "Photo on Unsplash",
  };
}

async function searchPexels(
  query: string,
  apiKey: string,
): Promise<ImageSearchResult | null> {
  const url = new URL("https://api.pexels.com/v1/search");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "1");
  url.searchParams.set("orientation", "landscape");

  const response = await fetch(url, {
    headers: { Authorization: apiKey },
    next: { revalidate: 86400 },
  });

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as {
    photos?: Array<{
      src?: { large?: string; medium?: string };
      photographer?: string;
    }>;
  };

  const photo = data.photos?.[0];
  const imageUrl = photo?.src?.large ?? photo?.src?.medium;
  if (!photo || !imageUrl) {
    return null;
  }

  return {
    url: imageUrl,
    provider: "pexels",
    attribution: photo.photographer
      ? `Photo by ${photo.photographer} on Pexels`
      : "Photo on Pexels",
  };
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("query")?.trim();

  if (!query) {
    return NextResponse.json({ error: "query is required." }, { status: 400 });
  }

  const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
  const pexelsKey = process.env.PEXELS_API_KEY;

  if (!unsplashKey && !pexelsKey) {
    return NextResponse.json(
      { error: "Configure UNSPLASH_ACCESS_KEY or PEXELS_API_KEY." },
      { status: 503 },
    );
  }

  try {
    let result: ImageSearchResult | null = null;

    if (unsplashKey) {
      result = await searchUnsplash(query, unsplashKey);
    }

    if (!result && pexelsKey) {
      result = await searchPexels(query, pexelsKey);
    }

    if (!result) {
      return NextResponse.json(
        { error: "No image found for this dish." },
        { status: 404 },
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Food image API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch food image." },
      { status: 500 },
    );
  }
}
