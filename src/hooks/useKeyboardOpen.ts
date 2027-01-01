import { useEffect, useState } from "react";

const KEYBOARD_THRESHOLD_PX = 140;
const WIDTH_CHANGE_THRESHOLD_PX = 20;

function isEditableElement(element: Element | null): boolean {
  if (!element) return false;
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  ) {
    return true;
  }
  return element instanceof HTMLElement && element.isContentEditable;
}

export function useKeyboardOpen(): boolean {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const visualViewport = window.visualViewport;
    const getHeight = () =>
      visualViewport ? visualViewport.height : window.innerHeight;
    const getWidth = () =>
      visualViewport ? visualViewport.width : window.innerWidth;

    let baselineHeight = getHeight();
    let lastWidth = getWidth();

    const evaluate = () => {
      const width = getWidth();
      const height = getHeight();
      const editableFocused = isEditableElement(document.activeElement);

      if (Math.abs(width - lastWidth) > WIDTH_CHANGE_THRESHOLD_PX) {
        lastWidth = width;
        baselineHeight = height;
        setKeyboardOpen(false);
        return;
      }

      if (!editableFocused) {
        baselineHeight = height;
        setKeyboardOpen(false);
        return;
      }

      setKeyboardOpen(baselineHeight - height > KEYBOARD_THRESHOLD_PX);
    };

    const handleOrientationChange = () => {
      lastWidth = getWidth();
      baselineHeight = getHeight();
      setKeyboardOpen(false);
    };

    window.addEventListener("focusin", evaluate);
    window.addEventListener("focusout", evaluate);
    window.addEventListener("resize", evaluate);
    window.addEventListener("orientationchange", handleOrientationChange);
    visualViewport?.addEventListener("resize", evaluate);

    return () => {
      window.removeEventListener("focusin", evaluate);
      window.removeEventListener("focusout", evaluate);
      window.removeEventListener("resize", evaluate);
      window.removeEventListener("orientationchange", handleOrientationChange);
      visualViewport?.removeEventListener("resize", evaluate);
    };
  }, []);

  return keyboardOpen;
}
