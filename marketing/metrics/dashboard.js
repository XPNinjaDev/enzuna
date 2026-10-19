const config = window.ENZUNA_METRICS_CONFIG;

if (!config?.supabaseUrl || !config?.supabaseAnonKey) {
  document.body.innerHTML =
    '<main class="page"><section class="panel panel-center"><h2>Missing config</h2><p>Copy <code>config.example.js</code> to <code>config.js</code> and fill in your Supabase publishable key.</p></section></main>';
  throw new Error('Missing ENZUNA_METRICS_CONFIG');
}

const supabase = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);

const els = {
  authControls: document.getElementById('auth-controls'),
  signedOut: document.getElementById('signed-out'),
  noAccess: document.getElementById('no-access'),
  dashboard: document.getElementById('dashboard'),
  signInButton: document.getElementById('sign-in-button'),
  refreshButton: document.getElementById('refresh-button'),
  summaryCards: document.getElementById('summary-cards'),
  latestDate: document.getElementById('latest-date'),
  topScreens: document.getElementById('top-screens'),
  featureUsage: document.getElementById('feature-usage'),
  retention: document.getElementById('retention'),
  dauChart: document.getElementById('dau-chart'),
  crashChart: document.getElementById('crash-chart'),
};

let dauChartInstance;
let crashChartInstance;

function show(section) {
  els.signedOut.classList.add('hidden');
  els.noAccess.classList.add('hidden');
  els.dashboard.classList.add('hidden');
  section.classList.remove('hidden');
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(Number(value ?? 0));
}

function formatDuration(seconds) {
  const total = Number(seconds ?? 0);
  if (!Number.isFinite(total) || total <= 0) return '—';
  if (total < 60) return `${Math.round(total)}s`;
  return `${Math.round(total / 60)}m`;
}

function metricValue(rows, source, name, fallback = 0) {
  const match = rows.find((row) => row.source === source && row.metric_name === name);
  return match ? Number(match.metric_value) : fallback;
}

function metricsForDate(rows, date) {
  return rows.filter((row) => row.metric_date === date);
}

function latestMetricDate(rows) {
  if (rows.length === 0) return null;
  return rows.reduce((latest, row) => (row.metric_date > latest ? row.metric_date : latest), rows[0].metric_date);
}

function renderTable(container, headers, rows) {
  if (rows.length === 0) {
    container.innerHTML = '<p class="meta">No data yet.</p>';
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`,
          )
          .join('')}
      </tbody>
    </table>
  `;
}

function renderSummaryCards(latestRows) {
  const cards = [
    ['DAU', formatNumber(metricValue(latestRows, 'posthog', 'dau'))],
    ['WAU', formatNumber(metricValue(latestRows, 'posthog', 'wau'))],
    ['MAU', formatNumber(metricValue(latestRows, 'posthog', 'mau'))],
    ['Sessions', formatNumber(metricValue(latestRows, 'posthog', 'sessions'))],
    [
      'Median session',
      formatDuration(metricValue(latestRows, 'posthog', 'median_session_duration_seconds')),
    ],
    ['Crash events', formatNumber(metricValue(latestRows, 'sentry', 'crash_events'))],
    ['New issues', formatNumber(metricValue(latestRows, 'sentry', 'issues_new'))],
  ];

  els.summaryCards.innerHTML = cards
    .map(
      ([label, value]) => `
        <article class="card">
          <p class="card-label">${label}</p>
          <p class="card-value">${value}</p>
        </article>
      `,
    )
    .join('');
}

function renderRetention(latestRows) {
  const cards = [
    ['D1 retention', `${formatNumber(metricValue(latestRows, 'posthog', 'retention_d1_pct'))}%`],
    ['D7 retention', `${formatNumber(metricValue(latestRows, 'posthog', 'retention_d7_pct'))}%`],
  ];

  els.retention.innerHTML = cards
    .map(
      ([label, value]) => `
        <article class="card">
          <p class="card-label">${label}</p>
          <p class="card-value">${value}</p>
        </article>
      `,
    )
    .join('');
}

function renderTopScreens(latestRows) {
  const rows = latestRows
    .filter((row) => row.metric_name.startsWith('top_screen:'))
    .sort((a, b) => Number(b.metric_value) - Number(a.metric_value))
    .slice(0, 10)
    .map((row, index) => [
      String(index + 1),
      row.metadata?.screen ?? row.metric_name.replace('top_screen:', ''),
      formatNumber(row.metric_value),
    ]);

  renderTable(els.topScreens, ['#', 'Screen', 'Views'], rows);
}

function renderFeatureUsage(latestRows) {
  const rows = latestRows
    .filter((row) => row.metric_name.startsWith('event:'))
    .sort((a, b) => Number(b.metric_value) - Number(a.metric_value))
    .map((row) => [row.metric_name.replace('event:', ''), formatNumber(row.metric_value)]);

  renderTable(els.featureUsage, ['Event', 'Count'], rows);
}

function buildSeries(rows, source, metricName) {
  const filtered = rows
    .filter((row) => row.source === source && row.metric_name === metricName)
    .sort((a, b) => a.metric_date.localeCompare(b.metric_date));

  return {
    labels: filtered.map((row) => row.metric_date),
    values: filtered.map((row) => Number(row.metric_value)),
  };
}

function renderChart(canvas, existingChart, label, color, series) {
  if (existingChart) existingChart.destroy();

  return new window.Chart(canvas, {
    type: 'line',
    data: {
      labels: series.labels,
      datasets: [
        {
          label,
          data: series.values,
          borderColor: color,
          backgroundColor: `${color}22`,
          fill: true,
          tension: 0.25,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { maxTicksLimit: 8 } },
        y: { beginAtZero: true },
      },
    },
  });
}

async function fetchMetrics() {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 30);
  const sinceDate = since.toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from('daily_metrics')
    .select('metric_date, source, metric_name, metric_value, metadata')
    .gte('metric_date', sinceDate)
    .order('metric_date', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

function renderDashboard(rows) {
  const latestDate = latestMetricDate(rows);
  if (!latestDate) {
    els.latestDate.textContent = 'No metrics collected yet.';
    renderSummaryCards([]);
    renderTopScreens([]);
    renderFeatureUsage([]);
    renderRetention([]);
    return;
  }

  const latestRows = metricsForDate(rows, latestDate);
  els.latestDate.textContent = `Latest metrics date: ${latestDate}`;

  renderSummaryCards(latestRows);
  renderTopScreens(latestRows);
  renderFeatureUsage(latestRows);
  renderRetention(latestRows);

  dauChartInstance = renderChart(
    els.dauChart,
    dauChartInstance,
    'DAU',
    '#4a6fa5',
    buildSeries(rows, 'posthog', 'dau'),
  );

  crashChartInstance = renderChart(
    els.crashChart,
    crashChartInstance,
    'Crash events',
    '#b42318',
    buildSeries(rows, 'sentry', 'crash_events'),
  );
}

async function loadDashboardForSession(session) {
  if (!session) {
    show(els.signedOut);
    return;
  }

  try {
    const rows = await fetchMetrics();
    if (rows.length === 0) {
      const { data: allowlist, error } = await supabase
        .from('metrics_allowed_users')
        .select('user_id')
        .maybeSingle();

      if (error || !allowlist) {
        show(els.noAccess);
        return;
      }
    }

    show(els.dashboard);
    renderDashboard(rows);
  } catch (error) {
    console.error(error);
    show(els.noAccess);
  }
}

function renderAuthControls(session) {
  if (!session) {
    els.authControls.innerHTML = '';
    return;
  }

  els.authControls.innerHTML = `
    <span class="meta">${session.user.email ?? session.user.id}</span>
    <button type="button" class="button button-secondary" id="sign-out-button">Sign out</button>
  `;

  document.getElementById('sign-out-button').addEventListener('click', async () => {
    await supabase.auth.signOut();
  });
}

els.signInButton.addEventListener('click', async () => {
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.href.split('#')[0],
    },
  });
});

els.refreshButton.addEventListener('click', async () => {
  const { data } = await supabase.auth.getSession();
  await loadDashboardForSession(data.session);
});

supabase.auth.onAuthStateChange((_event, session) => {
  renderAuthControls(session);
  loadDashboardForSession(session);
});

supabase.auth.getSession().then(({ data }) => {
  renderAuthControls(data.session);
  loadDashboardForSession(data.session);
});
