import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('binds each course once across Schedule Builder refreshes and skips unavailable names', async () => {
  vi.useFakeTimers()
  const sendMessage = vi.fn()
  vi.stubGlobal('chrome', { runtime: { sendMessage } })
  const observers: MutationObserver[] = []
  vi.stubGlobal('MutationObserver', class extends MutationObserver {
    constructor(callback: MutationCallback) {
      super(callback)
      observers.push(this)
    }
  })

  const row = document.createElement('div')
  row.className = 'course_box'
  row.innerHTML = `
    <h4 class="course_title"> CSC 101 </h4>
    <div class="campus_block"> Sample College </div>
    <div title="Instructor(s)"> <span>Test Instructor</span> </div>`
  const listen = vi.spyOn(row, 'addEventListener')
  document.body.append(row)
  try {
    await import('./index')
    const enter = (target: Element) => target.dispatchEvent(new MouseEvent('mouseenter'))
    const leave = (target: Element) => target.dispatchEvent(new MouseEvent('mouseleave'))
    enter(row)
    vi.advanceTimersByTime(399)
    expect(sendMessage).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(sendMessage).toHaveBeenCalledWith({
      type: 'FETCH_PROFESSOR', professorName: 'Test Instructor',
      schoolName: 'Sample College', courseCode: 'CSC 101',
    }, expect.any(Function))
    leave(row)

    const added = document.createElement('div')
    added.className = 'course_box'
    document.body.append(added)
    await Promise.resolve()
    added.append(document.createElement('h4'))
    await Promise.resolve()
    expect(listen.mock.calls.map(([type]) => type)).toEqual(['mouseenter', 'mouseleave'])
    for (const label of [null, '', 'STAFF', ' TBA ', 'To be announced']) {
      if (label !== null) added.innerHTML = `<div title="Instructor(s)">${label}</div>`
      enter(added)
      vi.advanceTimersByTime(400)
      leave(added)
    }
    added.innerHTML = '<div title="Instructor(s)">Example</div>'
    enter(added)
    leave(added)
    vi.advanceTimersByTime(400)
    expect(sendMessage).toHaveBeenCalledTimes(1)
    enter(added)
    vi.advanceTimersByTime(400)
    expect(sendMessage).toHaveBeenLastCalledWith({
      type: 'FETCH_PROFESSOR', professorName: 'Example', schoolName: 'CUNY', courseCode: '',
    }, expect.any(Function))
  } finally {
    for (const observer of observers) observer.disconnect()
  }
})
