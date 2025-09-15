---
title: "Invalid Properties Test"
status: "InvalidStatus"  # Not in allowed select options
priority: 999           # Invalid number range
due_date: "not-a-date"  # Invalid date format
tags: "not-an-array"    # Should be array but is string
completed: "maybe"      # Should be boolean but is string
---

# Invalid Properties Test

This file contains frontmatter with invalid property values that should fail validation.