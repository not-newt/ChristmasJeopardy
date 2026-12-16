/** Small DOM helpers shared by the UI modules. */

/**
 * Creates an element with a class name and optional text. Text is always set
 * through textContent, so names typed by players can never inject markup.
 */
export function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function createButton(className, text) {
  const button = createElement('button', className, text);
  button.type = 'button';
  return button;
}
