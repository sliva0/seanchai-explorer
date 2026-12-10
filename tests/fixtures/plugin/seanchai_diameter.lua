-- Seanchaí: a stand-in for the Wireshark plugin `seanchai wireshark-plugin` writes, for the tests.
-- seanchai:versions seanchai 0.2.0, corpus 2026.11.12
local EXPLORER = "https://sliva0.github.io/seanchai-explorer/" -- seanchai:explorer

local seanchai = Proto("seanchai", "Seanchaí")
-- The fields, the fields its filters read, the expert info fields and the reasons the Wireshark page says the plugin
-- has, in its order.
local REASON_ORDER = { "truncated", "unframed", "deep", "failed", "untyped",
  "unreadable", "codec", "request-unavailable", "request-incomplete",
  "flag-scope" }
local unchecked = ProtoField.uint32("seanchai.unchecked", "Not checked")
local reason = ProtoField.string("seanchai.unchecked.reason", "Reason")
local errors = ProtoField.uint32("seanchai.errors", "Errors")
local warnings = ProtoField.uint32("seanchai.warnings", "Warnings")
local notes = ProtoField.uint32("seanchai.notes", "Notes")
local other_reading = ProtoField.string("seanchai.other_reading", "Also read as")
local experts = {
  ProtoExpert.new("seanchai.violation", "Error", expert.group.MALFORMED, expert.severity.ERROR),
  ProtoExpert.new("seanchai.warning", "Warning", expert.group.PROTOCOL, expert.severity.WARN),
  ProtoExpert.new("seanchai.note", "Note", expert.group.PROTOCOL, expert.severity.NOTE),
  ProtoExpert.new("seanchai.interpreted", "Interpreted", expert.group.PROTOCOL, expert.severity.NOTE),
  ProtoExpert.new("seanchai.flag_preferred", "Preferred", expert.group.PROTOCOL, expert.severity.NOTE),
  ProtoExpert.new("seanchai.other_interpreted", "Other reading", expert.group.PROTOCOL, expert.severity.CHAT),
}
-- explorer links look like EXPLORER .. "#29061-6f0/17.6.2?name=AA-Answer"
return seanchai
