"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { useAuth } from "@/context/auth";
import { DeleteNotice, FetchNotices, UpdateNotice } from "@/Helper/AdminNotice";
import ColorRingLoader from "@/components/Common/Others/ColorRingLoader";

export default function EditNoticePage() {
  const nav = useRouter();
  const { authUser, IsLoading } = useAuth();
  const [notices, setNotices] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!IsLoading && !(authUser && authUser.isAdmin)) {
      nav.push("/login");
    }
  }, [authUser, IsLoading, nav]);

  const loadNotices = async () => {
    setLoading(true);
    try {
      const response = await FetchNotices();
      setNotices(response.data || []);
    } catch (error) {
      Swal.fire("Error!", error?.response?.data?.message || "Failed to load notices.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authUser && authUser.isAdmin) loadNotices();
  }, [authUser]);

  const selectNotice = (notice) => {
    setSelectedId(notice._id);
    setTitle(notice.title);
    setDetails(notice.details);
  };

  const updateNotice = async () => {
    if (!selectedId) return;
    setLoading(true);
    try {
      await UpdateNotice(selectedId, title, details);
      await Swal.fire("Done!", "Notice updated successfully.", "success");
      await loadNotices();
    } catch (error) {
      Swal.fire("Error!", error?.response?.data?.message || "Failed to update notice.", "error");
    } finally {
      setLoading(false);
    }
  };

  const deleteNotice = async () => {
    if (!selectedId) return;
    const confirmed = await Swal.fire({
      title: "Delete this notice?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Delete",
    });
    if (!confirmed.isConfirmed) return;

    setLoading(true);
    try {
      await DeleteNotice(selectedId);
      setSelectedId("");
      setTitle("");
      setDetails("");
      await loadNotices();
    } catch (error) {
      Swal.fire("Error!", error?.response?.data?.message || "Failed to delete notice.", "error");
    } finally {
      setLoading(false);
    }
  };

  if (IsLoading || !(authUser && authUser.isAdmin)) return null;

  return (
    <div className="my-10 m-2">
      <h2 className="text-center text-4xl font-bold pb-10">Edit Notice</h2>
      <div className="max-w-sm mx-auto space-y-5">
        {loading ? (
          <ColorRingLoader />
        ) : (
          <>
            {notices.length === 0 ? (
              <p className="text-center">No notices available.</p>
            ) : (
              <select
                className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg block w-full p-2.5"
                value={selectedId}
                onChange={(event) => {
                  const notice = notices.find((item) => item._id === event.target.value);
                  if (notice) selectNotice(notice);
                }}
              >
                <option value="">Select a notice</option>
                {notices.map((notice) => (
                  <option key={notice._id} value={notice._id}>
                    {notice.title}
                  </option>
                ))}
              </select>
            )}
            {selectedId && (
              <>
                <input
                  className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg block w-full p-2.5"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
                <textarea
                  rows="5"
                  className="block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border border-gray-300"
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                />
                <button type="button" onClick={updateNotice} className="w-full bg-blue-700 py-4 rounded-lg text-white">
                  Update Notice
                </button>
                <button type="button" onClick={deleteNotice} className="w-full bg-red-600 py-4 rounded-lg text-white">
                  Delete Notice
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
