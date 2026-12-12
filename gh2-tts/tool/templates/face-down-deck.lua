local PLACED = "placed"

function onLoad(savedState)
  if savedState ~= PLACED and not self.is_face_down then
    self.flip()
  end
end

function onSave()
  return PLACED
end
