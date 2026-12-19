import { describe, it, expect } from "vitest";
import { createEvent, fireEvent, render, waitFor } from "@testing-library/react";
import { mountApp } from "./helpers.jsx";
import { MediaPreview } from "../src/components/Media.jsx";

describe("Skillora Gallery media", () => {
  it("shows the supplied short videos with titles, likes, and service links", async () => {
    await mountApp("/gallery", { name: "Demo", email: "demo@skillora.com", role: "client" });
    await waitFor(() => expect(document.querySelectorAll(".gallery-reel")).toHaveLength(4));

    const reels = [...document.querySelectorAll(".gallery-reel")];
    const cabinet = reels.find((reel) => reel.querySelector("video").getAttribute("src") === "/videos/cabinet-installation.mp4");
    expect(cabinet.querySelector(".reel-title").textContent).toBe("Cabinet Installation");
    const video = cabinet.querySelector("video");
    expect(video.getAttribute("src")).toBe("/videos/cabinet-installation.mp4");
    expect(video.hasAttribute("controls")).toBe(false);
    const contextMenu = createEvent.contextMenu(video);
    fireEvent(video, contextMenu);
    expect(contextMenu.defaultPrevented).toBe(true);
    expect(cabinet.querySelector('a[href="/service/3"]')).toBeTruthy();
    expect(cabinet.querySelector(".reel-play").getAttribute("aria-label")).toBe("Play video");
    expect(cabinet.querySelector(".reel-views").getAttribute("aria-label")).toContain("views");
    expect(cabinet.querySelectorAll(".reel-social .reel-stat")).toHaveLength(2);
    const speed = cabinet.querySelector(".reel-speed");
    expect(speed.textContent).toBe("x1");
    fireEvent.click(speed);
    fireEvent.click([...cabinet.querySelectorAll('[role="menuitemradio"]')].find((item) => item.textContent === "1.5x"));
    expect(speed.textContent).toBe("x1.5");
    expect(video.playbackRate).toBe(1.5);
    const sound = cabinet.querySelector(".reel-sound");
    expect(video.muted).toBe(true);
    fireEvent.click(sound);
    await waitFor(() => expect(video.muted).toBe(false));
    expect(sound.getAttribute("aria-label")).toBe("Mute sound");
    fireEvent.click(sound);
    await waitFor(() => expect(video.muted).toBe(true));
    const like = cabinet.querySelector("button.like");
    await waitFor(() => expect(like.disabled).toBe(false));
    fireEvent.click(like);
    await waitFor(() => expect(like.getAttribute("aria-pressed")).toBe("true"));
  }, 15000);

  it("sends visitors to login before allowing a like", async () => {
    await mountApp("/gallery");
    const like = await waitFor(() => {
      const button = document.querySelector(".gallery-reel button.like");
      expect(button).toBeTruthy();
      expect(button.disabled).toBe(false);
      return button;
    });

    fireEvent.click(like);
    await waitFor(() => expect(document.querySelector(".frm .notice")).toBeTruthy());
    expect(document.querySelector(".gallery-reel")).toBeNull();
  });

  it("uses the service video instead of the artwork on the detail page", async () => {
    await mountApp("/service/3");
    await waitFor(() => expect(document.querySelector(".det .media video")).toBeTruthy());
    expect(document.querySelector(".det .media video").getAttribute("src")).toBe("/videos/cabinet-installation.mp4");
    expect(document.querySelector(".det .art")).toBeNull();
  });

  it("uses attached videos in homepage gallery previews", async () => {
    await mountApp("/");
    await waitFor(() => expect(document.querySelector(".home-gal video")).toBeTruthy());
    expect(document.querySelector('.home-gal video[src="/videos/cabinet-installation.mp4"]')).toBeTruthy();
  });

  it("uses attached videos in service-card previews", async () => {
    await mountApp("/explore");
    await waitFor(() => expect(document.querySelector('.sv[href="/service/3"] .media-preview video')).toBeTruthy());
    expect(document.querySelector('.sv[href="/service/3"] .media-preview video').getAttribute("src")).toBe("/videos/cabinet-installation.mp4");
  });

  it("marks previews that contain more than one image or video", () => {
    const { container } = render(<MediaPreview items={[
      { kind: "image", name: "one.jpg", url: "/one.jpg" },
      { kind: "video", name: "two.mp4", url: "/two.mp4" },
    ]} />);
    expect(container.querySelector(".multi-media-badge")).toBeTruthy();
  });
});
