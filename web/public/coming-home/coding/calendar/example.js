import {thumb} from '../art.js'
import {stages, project, record, advice, stageTitle} from '../development.mjs'

const byId = id => document.getElementById(id)
for (const section of document.querySelectorAll('[data-stage]')) {
  const guide = stages[section.dataset.stage]
  section.style.setProperty('--accent',guide.tone)
  section.querySelector('.stage').insertAdjacentHTML('afterbegin',thumb(guide))
}

// Only move the example meeting. Its original invite and the next week stay put.
const move = byId('move')
const review = byId('tuesday')
const free = byId('thursday')
const original = review.parentElement
const later = free.parentElement
move.hidden = false
move.onclick = () => {
  const moved = review.parentElement === original
  original.append(moved ? free : review)
  later.append(moved ? review : free)
  byId('destination').textContent = (moved ? 'Thursday, May 6' : 'Tuesday, May 4') + ' at 10 AM'
  move.textContent = moved ? 'Undo the move' : 'Move meeting 42 to Thursday'
}

// Use the path’s own recommendation logic with an in-memory example.
// Never load or save a visitor's projects, marks or audio position here.
const example = project('Team calendar','idea','example')
example.steps.bloom.mark = 7
record(example,false)
const step = example.steps.click
const checks = byId('checks')
function update() {
  step.mark = [...checks.querySelectorAll('input')].reduce((mark, input, i) =>
    input.checked ? mark | (1 << i) : mark, 0)
  const result = advice(example)
  byId('decision').textContent = result.repeat ?
    'Repeat ' + stageTitle(example) : 'Move on to ' + stageTitle(example,result.next)
  byId('question').textContent = result.repeat ? result.question : result.reason
}
stages.click.checks.forEach(([statement],i) => {
  const row = document.createElement('label')
  const check = document.createElement('input')
  check.type = 'checkbox'
  check.autocomplete = 'off'
  check.checked = i < 2
  row.append(check,statement)
  checks.append(row)
})
checks.onchange = update
update()
checks.parentElement.hidden = false

const jump = byId('jump')
jump.hidden = false
jump.onclick = () => jump.setAttribute('aria-expanded',String(jump.getAttribute('aria-expanded') !== 'true'))
