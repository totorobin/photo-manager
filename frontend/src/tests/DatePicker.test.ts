import { describe, it, expect, afterEach } from 'vitest';
import { createApp, h, ref, nextTick, type App } from 'vue';
import DatePicker from '@/components/info/DatePicker.vue';

interface Mounted {
  app: App;
  host: HTMLElement;
  value: { value: string };
}

const mounted: Mounted[] = [];

/** Mounts the picker with a v-model wrapper, so the tests can read what it writes. */
function mountPicker(initial: string): Mounted {
  const value = ref(initial);
  const host = document.createElement('div');
  document.body.appendChild(host);
  const app = createApp({
    render: () =>
      h(DatePicker, {
        modelValue: value.value,
        'onUpdate:modelValue': (v: string) => {
          value.value = v;
        },
      }),
  });
  app.mount(host);
  const entry = { app, host, value };
  mounted.push(entry);
  return entry;
}

afterEach(() => {
  for (const { app, host } of mounted.splice(0)) {
    app.unmount();
    host.remove();
  }
  document.body.innerHTML = '';
});

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const modal = () => byTestId('date-modal');
const preview = () => byTestId('date-preview')?.textContent?.trim();

async function click(id: string) {
  const el = byTestId(id);
  if (!el) throw new Error(`no element with data-testid "${id}"`);
  el.click();
  await nextTick();
}

async function openPicker() {
  await click('date-open');
}

async function selectTab(mode: 'day' | 'month' | 'year' | 'season') {
  await click(`date-tab-${mode}`);
}

describe('DatePicker field', () => {
  it('writes a typed value to the model', () => {
    const { host, value } = mountPicker('');
    const input = host.querySelector('input') as HTMLInputElement;

    input.value = '20 Juin 2020';
    input.dispatchEvent(new Event('input'));

    expect(value.value).toBe('20 Juin 2020');
  });

  it('shows the model value in the field as a French label', () => {
    const { host } = mountPicker('2020-06');
    expect((host.querySelector('input') as HTMLInputElement).value).toBe('Juin 2020');
  });

  it('keeps the field without opening the dialog until the calendar button is clicked', async () => {
    mountPicker('');
    expect(modal()).toBeNull();

    await openPicker();

    expect(modal()).not.toBeNull();
    expect(modal()?.getAttribute('aria-modal')).toBe('true');
  });
});

describe('DatePicker field display', () => {
  it('shows the value in French when the field is not focused', () => {
    const { host } = mountPicker('2020-06-20');
    expect((host.querySelector('input') as HTMLInputElement).value).toBe('20 Juin 2020');
  });

  it('shows the raw value while the field is focused', async () => {
    const { host } = mountPicker('2020-06-20');
    const input = host.querySelector('input') as HTMLInputElement;

    input.dispatchEvent(new Event('focus'));
    await nextTick();
    expect(input.value).toBe('2020-06-20');

    input.dispatchEvent(new Event('blur'));
    await nextTick();
    expect(input.value).toBe('20 Juin 2020');
  });

  it('shows the French label of a value picked in the dialog', async () => {
    const { host } = mountPicker('2020');
    await openPicker();
    await click('date-tab-season');
    await click('season-P');
    await click('date-apply');

    expect((host.querySelector('input') as HTMLInputElement).value).toBe('Printemps 2020');
  });
});

describe('DatePicker dialog', () => {
  it('starts on the day tab when the value is empty', async () => {
    mountPicker('');
    await openPicker();

    expect(byTestId('date-tab-day')?.getAttribute('aria-selected')).toBe('true');
    expect(byTestId('grid-day')).not.toBeNull();
    expect(preview()).toBe('—');
    expect(byTestId('date-apply')?.hasAttribute('disabled')).toBe(true);
  });

  it('pre-fills the day tab from a full date', async () => {
    mountPicker('2020-06-20');
    await openPicker();

    expect(byTestId('date-tab-day')?.getAttribute('aria-selected')).toBe('true');
    expect(byTestId('day-20')?.getAttribute('aria-pressed')).toBe('true');
    expect(preview()).toBe('2020-06-20');
  });

  it('falls back to an empty selection for a value outside the accepted formats', async () => {
    mountPicker('20 Juin 2020');
    await openPicker();

    expect(preview()).toBe('—');
    expect(byTestId('date-apply')?.hasAttribute('disabled')).toBe(true);
  });

  it('closes with Escape without changing the value', async () => {
    const { value } = mountPicker('2020-06-20');
    await openPicker();

    modal()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await nextTick();

    expect(modal()).toBeNull();
    expect(value.value).toBe('2020-06-20');
  });

  it('closes with Annuler without changing the value', async () => {
    const { value } = mountPicker('2020-06-20');
    await openPicker();

    await click('date-cancel');

    expect(modal()).toBeNull();
    expect(value.value).toBe('2020-06-20');
  });
});

describe('DatePicker day tab', () => {
  it('picks a day of the viewed month and writes YYYY-MM-DD', async () => {
    const { value } = mountPicker('2020-06-20');
    await openPicker();

    await click('day-5');
    expect(preview()).toBe('2020-06-05');

    await click('date-apply');
    expect(value.value).toBe('2020-06-05');
    expect(modal()).toBeNull();
  });

  it('moves between months and carries the year across December', async () => {
    mountPicker('2020-12-31');
    await openPicker();

    await click('date-day-next');
    expect(byTestId('grid-day')?.querySelector('.nav-label')?.textContent?.trim()).toBe('Janvier 2021');
  });
});

describe('DatePicker month tab', () => {
  it('picks a month of the viewed year and writes YYYY-MM', async () => {
    const { value } = mountPicker('2020');
    await openPicker();

    await selectTab('month');
    await click('month-3');
    expect(preview()).toBe('2020-03');

    await click('date-apply');
    expect(value.value).toBe('2020-03');
  });
});

describe('DatePicker year tab', () => {
  it('picks a year of the page and writes YYYY', async () => {
    const { value } = mountPicker('2020');
    await openPicker();

    await selectTab('year');
    await click('year-2019');
    expect(preview()).toBe('2019');

    await click('date-apply');
    expect(value.value).toBe('2019');
  });
});

describe('DatePicker keeps the year between tabs', () => {
  it('keeps a year picked in the year tab when switching to the month tab', async () => {
    const { value } = mountPicker('2020');
    await openPicker();

    await selectTab('year');
    await click('year-2018');
    await selectTab('month');

    expect(byTestId('grid-month')?.querySelector('.nav-label')?.textContent?.trim()).toBe('2018');

    await click('month-3');
    await click('date-apply');
    expect(value.value).toBe('2018-03');
  });

  it('keeps a year picked in the year tab when switching to the day tab', async () => {
    mountPicker('2020');
    await openPicker();

    await selectTab('year');
    await click('year-2018');
    await selectTab('day');

    expect(byTestId('grid-day')?.querySelector('.nav-label')?.textContent).toContain('2018');
  });

  it('keeps a year picked in the year tab when switching to the season tab', async () => {
    const { value } = mountPicker('2020');
    await openPicker();

    await selectTab('year');
    await click('year-2017');
    await selectTab('season');
    await click('season-E');
    await click('date-apply');

    expect(value.value).toBe('2017-07-E');
  });
});

describe('DatePicker keeps the month between tabs', () => {
  it('keeps a month picked in the month tab when switching to the day tab', async () => {
    const { value } = mountPicker('2020');
    await openPicker();

    await selectTab('month');
    await click('month-5');
    await selectTab('day');

    expect(byTestId('grid-day')?.querySelector('.nav-label')?.textContent?.trim()).toBe('Mai 2020');

    await click('day-10');
    await click('date-apply');
    expect(value.value).toBe('2020-05-10');
  });

  it('keeps the month and the year picked in the month tab when switching to the year tab', async () => {
    const { value } = mountPicker('2020');
    await openPicker();

    await selectTab('year');
    await click('year-2018');
    await selectTab('month');
    await click('month-11');
    await selectTab('day');
    await click('day-2');
    await click('date-apply');

    expect(value.value).toBe('2018-11-02');
  });
});

describe('DatePicker season tab', () => {
  it.each([
    ['H', '2020-01-H'],
    ['P', '2020-04-P'],
    ['E', '2020-07-E'],
    ['A', '2020-10-A'],
  ])('writes the first month of season %s as MM', async (season, expected) => {
    const { value } = mountPicker('2020');
    await openPicker();

    await selectTab('season');
    await click(`season-${season}`);
    expect(preview()).toBe(expected);

    await click('date-apply');
    expect(value.value).toBe(expected);
  });

  it('does not offer a month choice', async () => {
    mountPicker('2020');
    await openPicker();

    await selectTab('season');

    expect(byTestId('grid-season')).not.toBeNull();
    expect(byTestId('season-month-1')).toBeNull();
  });

  it('pre-fills the season tab from a season value', async () => {
    mountPicker('2020-10-A');
    await openPicker();

    expect(byTestId('date-tab-season')?.getAttribute('aria-selected')).toBe('true');
    expect(byTestId('season-A')?.getAttribute('aria-pressed')).toBe('true');
    expect(preview()).toBe('2020-10-A');
  });
});
