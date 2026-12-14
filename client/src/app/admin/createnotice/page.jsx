"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { useAuth } from "@/context/auth";
import { CreateNotice } from "@/Helper/AdminNotice";
import ColorRingLoader from "@/components/Common/Others/ColorRingLoader";

export default function CreateNoticePage() {
  const nav = useRouter();
  const { authUser, IsLoading } = useAuth();
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!IsLoading && !(authUser && authUser.isAdmin)) {
      nav.push("/login");
    }
  }, [authUser, IsLoading, nav]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      await CreateNotice(title, details);
      await Swal.fire("Done!", "Notice created successfully.", "success");
      nav.push("/admin/dashboard");
    } catch (error) {
      Swal.fire("Error!", error?.response?.data?.message || error.message || "Failed to create notice.", "error");
    } finally {
      setLoading(false);
    }
  };

  if (IsLoading || !(authUser && authUser.isAdmin)) return null;

  return (
    <div className="my-10 m-2">
      <h2 className="text-center text-4xl font-bold pb-10">Create Notice</h2>
      <form className="max-w-sm mx-auto" onSubmit={handleSubmit}>
        <div className="mb-5">
          <label htmlFor="notice-title" className="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
            Notice Title
          </label>
          <input
            id="notice-title"
            className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg block w-full p-2.5"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </div>
        <div className="mb-5">
          <label htmlFor="notice-details" className="block mb-2 text-sm font-medium text-gray-900 dark:text-white">
            Notice Details
          </label>
          <textarea
            id="notice-details"
            rows="5"
            className="block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border border-gray-300"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            required
          />
        </div>
        {loading ? (
          <ColorRingLoader />
        ) : (
          <button type="submit" className="w-full bg-blue-700 py-4 rounded-lg text-white">
            Create Notice
          </button>
        )}
      </form>
    </div>
  );
}
