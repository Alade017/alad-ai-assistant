import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AssistantContent } from './Assistant'

describe('Assistant message rendering', () => {
  it('renders unexpected content values without throwing or exposing object coercion', () => {
    for (const content of [null, 42, { unexpected: 'object' }, ['not', 'text']]) {
      let markup = ''
      expect(() => {
        markup = renderToStaticMarkup(createElement(AssistantContent, { content }))
      }).not.toThrow()
      expect(markup).not.toContain('[object Object]')
      expect(markup).not.toContain('unexpected')
    }
  })
})