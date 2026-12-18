-- Pandoc filter for DOCX teacher copies: turn lists inside answer blocks into
-- marked paragraphs, so they keep the green Answer style.
function Div(el)
  if el.attributes['custom-style'] == 'Answer' then
    local out = {}
    for _, b in ipairs(el.content) do
      if b.t == 'BulletList' or b.t == 'OrderedList' then
        local i = (b.t == 'OrderedList' and (b.start or 1) - 1) or 0
        for _, item in ipairs(b.content) do
          i = i + 1
          local mark = b.t == 'BulletList' and '• ' or (tostring(i) .. '. ')
          local first = true
          for _, ib in ipairs(item) do
            if (ib.t == 'Plain' or ib.t == 'Para') and first then
              table.insert(ib.content, 1, pandoc.Str(mark))
              table.insert(out, pandoc.Para(ib.content)); first = false
            elseif ib.t == 'Plain' then table.insert(out, pandoc.Para(ib.content))
            else table.insert(out, ib) end
          end
        end
      else table.insert(out, b) end
    end
    el.content = out
    return el
  end
end
