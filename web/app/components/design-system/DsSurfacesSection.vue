<template>
  <section id="surfaces" class="ds-section" data-testid="ds-surfaces">
    <h2 class="mbl-title mbl-title--3">
      Surfaces &amp; feedback
    </h2>
    <div class="ds-grid-2">
      <div class="ds-stack">
        <div class="mbl-card">
          <div class="mbl-card__content">
            <h3 class="mbl-title mbl-title--5">
              Card
            </h3>
            <p>
              <code>.mbl-card</code> + <code>__content</code>. Radius <code>--mbl-radius-card</code>.
            </p>
          </div>
        </div>
        <div class="mbl-card mbl-card--list-item ds-list-item">
          <span><b>Romans 8</b> · 39 verses</span>
          <span class="mbl-text-muted ds-tabular">Dec 11</span>
        </div>
        <div class="mbl-card mbl-card--list-item ds-list-item">
          <span><b>Psalm 23</b> · 6 verses</span>
          <span class="mbl-text-muted ds-tabular">Dec 10</span>
        </div>
        <a class="mbl-box" href="#surfaces">Interactive <code>a.mbl-box</code> — hover me</a>
        <div class="mbl-empty-state">
          <code>.mbl-empty-state</code> — No notes yet.
        </div>
      </div>
      <div class="ds-stack">
        <div class="mbl-message">
          <div class="mbl-message__header">
            Neutral message
          </div>
          <div class="mbl-message__body">
            Static footnote or caveat.
          </div>
        </div>
        <div class="mbl-message mbl-message--info">
          <div class="mbl-message__header">
            Info
          </div>
          <div class="mbl-message__body">
            Your reminder is set for 7:00 AM.
          </div>
        </div>
        <div class="mbl-message mbl-message--success">
          <div class="mbl-message__body">
            You finished the New Testament!
          </div>
        </div>
        <div v-for="tone in ['info', 'success', 'warning', 'danger']" :key="tone" :class="['mbl-notification', `mbl-notification--${tone}`]">
          <button type="button" class="mbl-delete" aria-label="Dismiss" />
          Notification — {{ tone }}
        </div>
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Navigation, table, dropdown
    </h3>
    <div class="ds-grid-2">
      <div class="mbl-box">
        <div class="mbl-tabs">
          <ul>
            <li><a class="router-link-exact-active" href="#surfaces">Overview</a></li>
            <li><a href="#surfaces">Books</a></li>
            <li><a href="#surfaces">Trend</a></li>
          </ul>
        </div>
        <div class="mbl-table-wrap">
          <table class="mbl-table mbl-table--striped mbl-table--full">
            <thead><tr><th>Book</th><th>Chapters</th><th>Read</th></tr></thead>
            <tbody>
              <tr><td>Genesis</td><td class="ds-tabular">50</td><td class="ds-tabular">100%</td></tr>
              <tr><td>Exodus</td><td class="ds-tabular">40</td><td class="ds-tabular">62%</td></tr>
              <tr><td>Leviticus</td><td class="ds-tabular">27</td><td class="ds-tabular">11%</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="mbl-box ds-dropdown-host">
        <div class="mbl-dropdown mbl-dropdown--right ds-dropdown-right">
          <div class="mbl-dropdown__trigger">
            <button type="button" class="mbl-button">
              <code>--right</code>, closed
            </button>
          </div>
        </div>
        <div class="mbl-dropdown mbl-dropdown--active">
          <div class="mbl-dropdown__trigger">
            <button type="button" class="mbl-button">
              Actions
            </button>
          </div>
          <div class="mbl-dropdown__menu">
            <div class="mbl-dropdown__content">
              <a class="mbl-dropdown__item" href="#surfaces">Edit entry</a>
              <a class="mbl-dropdown__item" href="#surfaces">Add note</a>
              <a class="mbl-dropdown__item" href="#surfaces">Delete</a>
            </div>
          </div>
        </div>
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Modals
    </h3>
    <p class="ds-note">
      Static copies, contained in a frame. The Components section opens the real ones.
    </p>
    <div class="ds-grid-2">
      <div class="ds-viewport" data-testid="ds-modal">
        <div class="mbl-modal mbl-modal--active">
          <div class="mbl-modal__backdrop" />
          <div class="mbl-modal__card">
            <header class="mbl-modal__head">
              <p class="mbl-modal__title">
                Edit log entry
              </p>
              <button type="button" class="mbl-delete" aria-label="Close" />
            </header>
            <section class="mbl-modal__body">
              <code>.mbl-modal</code> with head, body and foot.
            </section>
            <footer class="mbl-modal__foot">
              <button type="button" class="mbl-button mbl-button--primary">
                Save
              </button>
              <button type="button" class="mbl-button">
                Cancel
              </button>
            </footer>
          </div>
        </div>
      </div>
      <div class="ds-viewport">
        <div class="mbl-popup-modal">
          <div class="mbl-popup-modal__card">
            <div class="mbl-title mbl-title--4">
              Delete entry?
            </div>
            <div class="mbl-content">
              <p><code>.mbl-popup-modal</code> has no title bar.</p>
            </div>
            <div class="mbl-button-group">
              <button type="button" class="mbl-button mbl-button--danger">
                Delete
              </button>
              <button type="button" class="mbl-button mbl-button--light">
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <h3 class="mbl-title mbl-title--6">
      Layout helpers
    </h3>
    <div class="ds-grid-2">
      <div class="mbl-box">
        <div class="mbl-level">
          <div class="mbl-level-left">
            <div class="mbl-level-item">
              <code>.mbl-level-left</code>
            </div>
          </div>
          <div class="mbl-level-right">
            <div class="mbl-level-item">
              <code>.mbl-level-right</code>
            </div>
          </div>
        </div>
        <div class="mbl-level mbl-level--mobile">
          <div class="mbl-level-item">
            <code>.mbl-level--mobile</code>
          </div>
          <div class="mbl-level-item">
            item
          </div>
        </div>
        <div class="mbl-flex mbl-bg-muted">
          <code>.mbl-flex .mbl-bg-muted</code>
        </div>
        <p class="mbl-text-center">
          <code>.mbl-text-center</code>
        </p>
        <p class="mbl-hidden-mobile">
          <code>.mbl-hidden-mobile</code>: visible from tablet up
        </p>
        <p class="mbl-hidden-tablet">
          <code>.mbl-hidden-tablet</code>: visible on mobile only
        </p>
        <div class="mbl-section ds-outlined">
          <div class="mbl-container ds-outlined">
            <code>.mbl-section</code> &gt; <code>.mbl-container</code>
          </div>
        </div>
      </div>
      <div class="phone-frame">
        <img src="/icon.png" alt="Placeholder screenshot in .phone-frame">
      </div>
    </div>
  </section>
</template>
