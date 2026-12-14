import React from "react";

// Mandatory/optional status pill. The parentheses stay in the accessible name
// and in innerText ("Label (Wajib)") but are hidden visually (font-size 0,
// not absolute positioning, which would break innerText into lines).
export function RequirementTag({ mandatory }: { mandatory: boolean }) {
  return (
    <span
      className={`requirement-tag ${mandatory ? "requirement-tag-mandatory" : "requirement-tag-optional"}`}
    >
      <span className="requirement-tag-paren">(</span>
      {mandatory ? "Wajib" : "Opsional"}
      <span className="requirement-tag-paren">)</span>
    </span>
  );
}
