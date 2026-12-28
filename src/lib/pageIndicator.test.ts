import { describe, expect, it } from 'vitest'
import { DOT_PX, DOT_STEP_PX, highlightBox } from './pageIndicator'

describe('highlightBox', () => {
  it('sits on a dot when a page is settled', () => {
    expect(highlightBox(0, 2)).toEqual({ left: 0, width: DOT_PX })
    expect(highlightBox(1, 2)).toEqual({ left: DOT_STEP_PX, width: DOT_PX })
  })

  it('stretches across both dots halfway through a swipe', () => {
    expect(highlightBox(0.5, 2)).toEqual({ left: 0, width: DOT_STEP_PX + DOT_PX })
  })

  it('stays within the dots when the track overscrolls', () => {
    expect(highlightBox(-0.3, 2)).toEqual(highlightBox(0, 2))
    expect(highlightBox(1.4, 2)).toEqual(highlightBox(1, 2))
  })

  it('jumps between dots without stretching when motion is reduced', () => {
    expect(highlightBox(0.4, 2, true)).toEqual({ left: 0, width: DOT_PX })
    expect(highlightBox(0.6, 2, true)).toEqual({ left: DOT_STEP_PX, width: DOT_PX })
  })
})
