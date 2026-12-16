import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  searchDocsRag,
  searchMovies,
  getRelatedMovies,
  getAllTags,
  getMoviesByTag,
  searchMoviesRag,
  getTop10Movies,
} = vi.hoisted(() => ({
  searchDocsRag: vi.fn(),
  searchMovies: vi.fn(),
  getRelatedMovies: vi.fn(),
  getAllTags: vi.fn(),
  getMoviesByTag: vi.fn(),
  searchMoviesRag: vi.fn(),
  getTop10Movies: vi.fn(),
}));

vi.mock("@/lib/docs", () => ({ searchDocsRag }));
vi.mock("@/services/movies", () => ({
  searchMovies,
  getRelatedMovies,
}));
vi.mock("@/services/tags", () => ({
  getAllTags,
  getMoviesByTag,
}));
vi.mock("@/lib/ai/rag", () => ({ searchMoviesRag }));
vi.mock("@/services/top10-movies", () => ({ getTop10Movies }));

import { userTools } from "@/services/chat-tools";

describe("searchPlatformDocs chat tool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns help article content for the assistant and source cards for the UI", async () => {
    searchDocsRag.mockResolvedValue([
      {
        title: "Requesting a movie",
        slug: "requesting-movies",
        url: "/docs/requesting-movies",
        summary: "How to request a movie.",
        content: "Sign in and submit a request from the Request a Movie page.",
      },
    ]);

    const tool = userTools.searchPlatformDocs;
    if (!tool?.execute) throw new Error("searchPlatformDocs is not registered");
    const result = await tool.execute(
      { question: "How do I request a movie?" },
      { toolCallId: "test", messages: [] }
    );

    expect(searchDocsRag).toHaveBeenCalledWith("How do I request a movie?", 3);
    expect(result).toEqual({
      sources: [
        {
          title: "Requesting a movie",
          slug: "requesting-movies",
          url: "/docs/requesting-movies",
          summary: "How to request a movie.",
        },
      ],
      articles: [
        {
          title: "Requesting a movie",
          url: "/docs/requesting-movies",
          content: "Sign in and submit a request from the Request a Movie page.",
        },
      ],
    });
  });

  it("returns a logged tool failure shape when help search fails", async () => {
    searchDocsRag.mockRejectedValue(new Error("Vector search unavailable"));

    const tool = userTools.searchPlatformDocs;
    if (!tool?.execute) throw new Error("searchPlatformDocs is not registered");
    const result = await tool.execute(
      { question: "How do I request a movie?" },
      { toolCallId: "test", messages: [] }
    );

    expect(result).toEqual({
      sources: [],
      articles: [],
      error: "That search is unavailable right now. Please try again.",
    });
  });
});
