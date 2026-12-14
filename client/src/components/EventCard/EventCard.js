"use client";
import Link from "next/link";
import React, { useState } from "react";
import AnimatedElement from '@/components/Common/Animation/AnimatedElement';
import { useAuth } from "@/context/auth";
import ThreeDot from "./ThreeDot";

export default function EventCard({ data }) {
  const [ReadMore, setReadMore] = useState(false);
  const { authUser, IsLoading, setAuthUser } = useAuth();

  const title = data.title || data.Title || "Untitled event";
  const details =
    data.details ||
    data.Description ||
    data.description ||
    "No details available";
  const poster =
    data.posterURL ||
    data.BannerPic ||
    data.imageUrl ||
    "/path/to/fallback-image.jpg";

  return (
    <>
      {/* Card */}
      <AnimatedElement>
        <div className="rounded-lg min-h-96">
          <img 
            className="md:h-48 h-40 w-full rounded-lg object-cover object-center" 
            src={poster}
            alt={title}
          />
          <div className="p-2">
            <h1 className="title-font text-lg font-bold text-gray-900 mb-3">{title}</h1>
            <p className="leading-relaxed text-sm sm:text-lg mb-3 text-gray-700">
              {ReadMore ? details : details.substring(0, 100) + (details.length > 100 ? "..." : "")}
            </p>
            <div className="flex justify-between">
              {details.length > 100 && (
                <div className="flex items-center flex-wrap">
                  <button 
                    onClick={() => setReadMore(prev => !prev)} 
                    className="text-indigo-800 font-bold inline-flex items-center px-2 py-1 hover:underline">
                    {ReadMore ? "Read Less" : "Read More..."}
                  </button>
                </div>
              )}
              <ThreeDot id={data._id || null} /> {/* Fallback to null if _id is missing */}
            </div>
          </div>
        </div>
      </AnimatedElement>
    </>
  );
}