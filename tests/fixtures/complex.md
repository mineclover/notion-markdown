# Complex Test Document

This document tests various advanced markdown features and formatting options.

## Text Formatting Varieties

Here we demonstrate different text formatting options:

- **Bold text** for emphasis
- *Italic text* for subtle emphasis
- ***Bold and italic combined***
- ~~Strikethrough text~~ for deleted content
- `Inline code` for technical terms
- Regular paragraph text for comparison

## Code Blocks

### JavaScript Example

```javascript
function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

console.log(fibonacci(10)); // Output: 55
```

### Python Example

```python
def quicksort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    middle = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quicksort(left) + middle + quicksort(right)

print(quicksort([3,1,4,1,5,9,2,6,5,3,5]))
```

## List Variations

### Unordered Lists with Nesting

- Top level item 1
  - Nested item 1.1
  - Nested item 1.2
    - Deep nested item 1.2.1
    - Deep nested item 1.2.2
- Top level item 2
- Top level item 3
  - Nested item 3.1

### Ordered Lists

1. First numbered item
2. Second numbered item
   1. Nested numbered item 2.1
   2. Nested numbered item 2.2
3. Third numbered item

### Mixed Lists

1. Ordered item with unordered sub-items:
   - Sub-item A
   - Sub-item B
2. Another ordered item
   - More sub-items
     1. Nested ordered in unordered
     2. Another nested ordered

## Tables

### Basic Table

| Column 1 | Column 2 | Column 3 |
|----------|----------|----------|
| Row 1, Col 1 | Row 1, Col 2 | Row 1, Col 3 |
| Row 2, Col 1 | Row 2, Col 2 | Row 2, Col 3 |
| Row 3, Col 1 | Row 3, Col 2 | Row 3, Col 3 |

### Table with Alignment

| Left Aligned | Center Aligned | Right Aligned |
|:-------------|:--------------:|--------------:|
| Left text    | Center text    | Right text    |
| More left    | More center    | More right    |

## Links and References

Here are various types of links:

- [External link to example.com](https://example.com)
- [External link with title](https://github.com "GitHub Homepage")
- [Reference-style link][1]
- [Another reference link][reference-id]

[1]: https://www.example.org
[reference-id]: https://www.notion.so

## Blockquotes

### Simple Quote

> This is a simple blockquote with a single paragraph of text.

### Multi-paragraph Quote

> This is the first paragraph of a multi-paragraph blockquote.
>
> This is the second paragraph. Blockquotes can contain multiple paragraphs and even other markdown elements.
>
> - They can contain lists
> - Like this unordered list
> - With multiple items

### Nested Quotes

> This is a top-level quote.
> 
> > This is a nested quote within the first quote.
> > It provides additional context or commentary.
> 
> Back to the top-level quote for final thoughts.

## Horizontal Rules

Content above the rule.

---

Content below the first rule.

***

Content below the second rule.

___

Content below the third rule.

## Special Characters and Escaping

Here are some special characters that need proper handling:

- Ampersand: & (should render as-is)
- Less than: < (should be escaped in HTML)
- Greater than: > (should be escaped in HTML)
- Quotes: "double" and 'single'
- Backslash escapes: \* \_ \# \[ \]

## Line Breaks and Spacing

This paragraph has a soft line break  
right here (two spaces at end of previous line).

This paragraph has a hard line break.

And this paragraph is separated by multiple blank lines.

## Edge Cases

### Empty Elements

- 
- Empty list item above
- Regular list item

### Whitespace Handling

Text with    multiple    spaces    between    words.

	Text with tab indentation.

### Unicode and Emoji

Testing Unicode support: café, naïve, résumé

Testing Emoji support: 🚀 📝 ✅ ⭐ 🎉

## Conclusion

This complex document tests a wide variety of markdown features including:

1. Multiple header levels (H1-H3)
2. Various text formatting options
3. Code blocks with syntax highlighting
4. Nested lists (both ordered and unordered)
5. Tables with different alignments
6. Multiple types of links
7. Complex blockquotes with nesting
8. Horizontal rules in different styles
9. Special character handling
10. Unicode and emoji support

This should provide a comprehensive test of the markdown parsing and Notion conversion capabilities.