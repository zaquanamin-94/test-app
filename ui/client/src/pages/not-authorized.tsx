import React from "react";

export default function NotAuthorized() {
  return (
    <div className="flex flex-col items-center justify-center h-full">
      <h1 className="text-2xl font-bold mb-4">Not Authorized</h1>
      <p className="text-neutral-500">You do not have permission to view this page.</p>
    </div>
  );
} 