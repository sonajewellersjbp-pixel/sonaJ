"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Heart,
  Mic,
  Search,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";

export function HeaderAndBanner() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    user,
    settings,
    cartCount,
    favorites,
    searchQuery,
    setSearchQuery,
    setSelectedCategory,
    setCartDrawerOpen,
    setAuthModalOpen,
    setVisualSearchOpen,
    showToast,
  } = useStore();

  const announcements = settings.announcements;
  const [announcementIndex, setAnnouncementIndex] = useState(0);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    if (announcements.length <= 1) return;
    const timer = setInterval(() => {
      setAnnouncementIndex((prev) => (prev + 1) % announcements.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [announcements.length]);

  const safeAnnouncementIndex =
    announcements.length > 0 ? announcementIndex % announcements.length : 0;

  const handleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const SpeechRecognition =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast(
        "Voice search requires Chrome/Edge speech support — try typing 'Kundan' or 'Jhumka'",
        "info"
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    setListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || "";
      if (transcript) {
        setSearchQuery(transcript);
        showToast(`Searching for "${transcript}"`);
        if (pathname !== "/") router.push("/#collection");
      }
    };
    recognition.onerror = () => {
      setListening(false);
      showToast("Could not capture voice. Please try typing your query.", "info");
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pathname !== "/") {
      router.push("/#collection");
    } else {
      document
        .getElementById("collection")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <>
      {/* Top Announcement Slider */}
      {announcements.length > 0 && (
        <div className="bg-[#FBEAE3] text-[#2A181D] border-b border-[#E6D5CF]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-9 flex items-center justify-between text-[11px] sm:text-xs font-medium tracking-wide">
            <button
              type="button"
              onClick={() =>
                setAnnouncementIndex(
                  (i) => (i - 1 + announcements.length) % announcements.length
                )
              }
              aria-label="Previous announcement"
              className="p-1 text-[#6E4D55] hover:text-[#B52B4B] transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>

            <p className="truncate text-center px-2">
              {announcements[safeAnnouncementIndex]}
            </p>

            <button
              type="button"
              onClick={() =>
                setAnnouncementIndex((i) => (i + 1) % announcements.length)
              }
              aria-label="Next announcement"
              className="p-1 text-[#6E4D55] hover:text-[#B52B4B] transition"
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}

      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E6D5CF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="h-16 sm:h-[72px] flex items-center justify-between gap-3">
            {/* Brand Logo */}
            <Link
              href="/"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
              className="flex flex-col leading-none shrink-0 group"
            >
              <span className="font-editorial text-2xl sm:text-[28px] font-semibold tracking-[0.06em] text-[#2A181D] group-hover:text-[#B52B4B] transition">
                {settings.brandName}
              </span>
              <span className="text-[9px] sm:text-[10px] tracking-[0.34em] uppercase text-[#B52B4B] font-semibold mt-0.5">
                {settings.brandSubtitle}
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-[#4A2E35]">
              <Link
                href="/#catalog"
                className="hover:text-[#B52B4B] transition"
              >
                Shop Catalog
              </Link>
              <Link
                href="/#collection"
                className="hover:text-[#B52B4B] transition"
              >
                Festive Edit
              </Link>
              <Link
                href="/orders"
                className="hover:text-[#B52B4B] transition"
              >
                My Orders
              </Link>
            </nav>

            {/* Pill-Shaped Search Bar (Desktop & Tablet) */}
            <form
              onSubmit={handleSearchSubmit}
              className="hidden md:flex items-center flex-1 max-w-md mx-2 relative"
            >
              <Search
                className="w-4 h-4 text-[#7A5B63] absolute left-4 pointer-events-none"
                strokeWidth={1.35}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Gram Jewellery, Rajwadi, AD, Bangles..."
                className="w-full rounded-full border border-[#E6D5CF] bg-[#FBEAE3]/40 hover:bg-[#FBEAE3]/60 focus:bg-white pl-10 pr-24 py-2 text-xs sm:text-sm text-[#2A181D] placeholder:text-[#8A6A72] focus:outline-none focus:border-[#B52B4B] transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-16 p-1 text-[#7A5B63] hover:text-[#B52B4B]"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
              <div className="absolute right-2.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setVisualSearchOpen(true)}
                  title="Visual Camera Search"
                  aria-label="Search by camera or photo"
                  className="p-1.5 rounded-full text-[#4A2E35] hover:text-[#B52B4B] hover:bg-[#FBEAE3] transition"
                >
                  <Camera className="w-4 h-4" strokeWidth={1.35} />
                </button>
                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  title="Voice Search"
                  aria-label="Search by voice"
                  className={`p-1.5 rounded-full transition ${
                    listening
                      ? "bg-[#B52B4B] text-white animate-pulse"
                      : "text-[#4A2E35] hover:text-[#B52B4B] hover:bg-[#FBEAE3]"
                  }`}
                >
                  <Mic className="w-4 h-4" strokeWidth={1.35} />
                </button>
              </div>
            </form>

            {/* Thin-Stroke Utility Icons */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <Link
                href="/wishlist"
                aria-label="Saved Wishlist"
                className="relative p-2 rounded-full text-[#2A181D] hover:bg-[#FBEAE3] hover:text-[#B52B4B] transition"
              >
                <Heart className="w-5 h-5" strokeWidth={1.35} />
                {favorites.length > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B52B4B] text-white text-[10px] font-bold flex items-center justify-center">
                    {favorites.length}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                aria-label="Shopping Bag"
                className="relative p-2 rounded-full text-[#2A181D] hover:bg-[#FBEAE3] hover:text-[#B52B4B] transition"
              >
                <ShoppingBag className="w-5 h-5" strokeWidth={1.35} />
                {cartCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B52B4B] text-white text-[10px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                aria-label="Customer Account"
                className="inline-flex items-center gap-2 rounded-full border border-[#E6D5CF] hover:border-[#B52B4B] px-2.5 sm:px-3.5 py-1.5 text-xs font-medium text-[#2A181D] hover:bg-[#FBEAE3]/50 transition"
              >
                {user?.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "Customer"}
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-[#B52B4B]" strokeWidth={1.5} />
                )}
                <span className="hidden sm:inline max-w-[100px] truncate">
                  {user
                    ? (user.displayName || user.email || "Patron")
                        .trim()
                        .split(/\s+/)[0] || "Patron"
                    : "Sign In"}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Pill-Shaped Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="md:hidden pb-3 relative flex items-center"
          >
            <Search
              className="w-4 h-4 text-[#7A5B63] absolute left-4 pointer-events-none"
              strokeWidth={1.35}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Rajwadi, AD, Mosonite, Bangles..."
              className="w-full rounded-full border border-[#E6D5CF] bg-[#FBEAE3]/45 focus:bg-white pl-10 pr-24 py-2 text-xs text-[#2A181D] placeholder:text-[#8A6A72] focus:outline-none focus:border-[#B52B4B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-16 bottom-4.5 p-1 text-[#7A5B63] hover:text-[#B52B4B]"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            )}
            <div className="absolute right-2.5 bottom-4 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVisualSearchOpen(true)}
                aria-label="Visual camera search"
                className="p-1.5 rounded-full text-[#4A2E35] hover:text-[#B52B4B]"
              >
                <Camera className="w-4 h-4" strokeWidth={1.35} />
              </button>
              <button
                type="button"
                onClick={handleVoiceSearch}
                aria-label="Voice search"
                className={`p-1.5 rounded-full ${
                  listening ? "bg-[#B52B4B] text-white" : "text-[#4A2E35]"
                }`}
              >
                <Mic className="w-4 h-4" strokeWidth={1.35} />
              </button>
            </div>
          </form>
        </div>
      </header>
    </>
  );
}
