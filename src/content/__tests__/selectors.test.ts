import { describe, expect, it } from "vitest";
import { findCardContainer, isLikelyBatchWrapper } from "../selectors";

describe("isLikelyBatchWrapper", () => {
  it("accepts a wrapper whose direct children are article cards", () => {
    document.body.innerHTML = `
      <div id="batch">
        <div><a href="/alice/n/abc123">記事A</a></div>
        <div><a href="/bob/n/def456">記事B</a></div>
        <div><a href="/carol/n/ghi789">記事C</a></div>
      </div>
    `;

    const batch = document.querySelector<HTMLElement>("#batch");

    expect(batch).not.toBeNull();
    expect(isLikelyBatchWrapper(batch as HTMLElement)).toBe(true);
  });

  it("rejects profile page content wrappers that contain sections around article grids", () => {
    document.body.innerHTML = `
      <div id="profile-content">
        <header>
          <h1>プロフィール</h1>
        </header>
        <section>
          <h2>マガジン</h2>
          <div>
            <a href="/alice/n/abc123">記事A</a>
            <a href="/alice/n/def456">記事B</a>
          </div>
        </section>
        <section>
          <button>新着</button>
          <div class="grid">
            <div><a href="/alice/n/ghi789">記事C</a></div>
            <div><a href="/alice/n/jkl012">記事D</a></div>
          </div>
        </section>
      </div>
    `;

    const profileContent =
      document.querySelector<HTMLElement>("#profile-content");

    expect(profileContent).not.toBeNull();
    expect(isLikelyBatchWrapper(profileContent as HTMLElement)).toBe(false);
  });

  it("rejects wrappers whose direct children are section groups, not cards", () => {
    document.body.innerHTML = `
      <div id="section-wrapper">
        <section>
          <div>
            <div><a href="/alice/n/abc123">記事A</a></div>
            <div><a href="/alice/n/def456">記事B</a></div>
          </div>
        </section>
        <section>
          <div>
            <div><a href="/alice/n/ghi789">記事C</a></div>
            <div><a href="/alice/n/jkl012">記事D</a></div>
          </div>
        </section>
      </div>
    `;

    const sectionWrapper =
      document.querySelector<HTMLElement>("#section-wrapper");

    expect(sectionWrapper).not.toBeNull();
    expect(isLikelyBatchWrapper(sectionWrapper as HTMLElement)).toBe(false);
  });
});

describe("findCardContainer", () => {
  it("returns the inner card from a profile page article grid", () => {
    document.body.innerHTML = `
      <main>
        <div class="grid" id="page-layout">
          <div id="profile-column">
            <section>
              <div class="grid">
                <div id="card-a">
                  <div><a id="article-link" href="/alice/n/abc123">記事A</a></div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    `;

    const link = document.querySelector<HTMLElement>("#article-link");
    const card = document.querySelector<HTMLElement>("#card-a");

    expect(link).not.toBeNull();
    expect(card).not.toBeNull();
    expect(findCardContainer(link as HTMLElement)).toBe(card);
  });
});
