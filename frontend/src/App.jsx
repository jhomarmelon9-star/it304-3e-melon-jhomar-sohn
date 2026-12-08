import { useEffect, useState } from 'react'
import { api, setUnauthorizedHandler } from './api.js'

export default function App() {
  const [user, setUser] = useState(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const [documents, setDocuments] = useState([])
  const [offices, setOffices] = useState([])

  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Add Document form fields
  const [title, setTitle] = useState('')
  const [sender, setSender] = useState('')
  const [receivedDate, setReceivedDate] = useState('')

  // Forward Document panel
  const [forwardDoc, setForwardDoc] = useState(null)
  const [toOfficeId, setToOfficeId] = useState('')
  const [remarks, setRemarks] = useState('')
  const [forwarding, setForwarding] = useState(false)
  const [receivingId, setReceivingId] = useState(null)

  // Search and filter
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  // Pagination
  const [page, setPage] = useState(1)

  // Change password panel
  const [showPasswordPanel, setShowPasswordPanel] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [changingPw, setChangingPw] = useState(false)

  // Create staff account form
  const [newName, setNewName] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newOfficeId, setNewOfficeId] = useState('')
  const [creating, setCreating] = useState(false)

  // Routing history panel
  const [historyDoc, setHistoryDoc] = useState(null)
  const [historyRows, setHistoryRows] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyTotals, setHistoryTotals] = useState([])

  // Edit Document panel (Records Officer)
  const [editDoc, setEditDoc] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [editSender, setEditSender] = useState('')
  const [editDate, setEditDate] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  // Office form (Records Officer)
  const [showOfficeForm, setShowOfficeForm] = useState(false)
  const [officeEditId, setOfficeEditId] = useState(null)
  const [officeName, setOfficeName] = useState('')
  const [officeLocation, setOfficeLocation] = useState('')
  const [officeContact, setOfficeContact] = useState('')
  const [savingOffice, setSavingOffice] = useState(false)

  async function loadDashboard() {
    setLoading(true)
    setError('')

    try {
      const [documentResult, officeResult] = await Promise.all([
        api.get('documents.php'),
        api.get('offices.php'),
      ])

      setDocuments(documentResult.data || [])
      setOffices(officeResult.data || [])
    } catch (err) {
      setError(err.message || 'Unable to load dashboard.')
    } finally {
      setLoading(false)
    }
  }

  // Register a new document
  async function addDocument(e) {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!title.trim() || !sender.trim() || !receivedDate) {
      setError('Please complete all required fields.')
      return
    }

    setSubmitting(true)

    try {
      const result = await api.post('documents.php', {
        title: title.trim(),
        sender: sender.trim(),
        received_date: receivedDate,
      })

      // Read the returned document details.
      const newDocument =
        result?.document ||
        result?.data?.document ||
        result?.data ||
        result

      const trackingNumber =
        newDocument?.tracking_number ||
        result?.tracking_number

      setSuccess(
        trackingNumber
          ? `Document successfully registered! Tracking Number: ${trackingNumber}`
          : result?.message || 'Document successfully registered!'
      )

      // Clear the form
      setTitle('')
      setSender('')
      setReceivedDate('')

      // Refresh the document table (newest documents appear on page 1)
      setPage(1)
      await loadDashboard()

    } catch (err) {
      setError(err.message || 'Failed to register document.')
    } finally {
      setSubmitting(false)
    }
  }

  // Can this user forward this document?
  function canForward(doc) {
    return (
      user &&
      ['records_officer', 'office_staff'].includes(user.role) &&
      Number(doc.current_office_id) === Number(user.office_id) &&
      doc.status !== 'in_transit'
    )
  }

  // Can this user receive this document? (forwarded to their office, not yet received)
  function canReceive(doc) {
    return (
      user &&
      ['records_officer', 'office_staff'].includes(user.role) &&
      Number(doc.current_office_id) === Number(user.office_id) &&
      doc.status === 'in_transit'
    )
  }

  // Receive a document that was forwarded to this office
  async function receiveDocument(doc) {
    setError('')
    setSuccess('')
    setReceivingId(doc.id)

    try {
      await api.put('routing.php', { document_id: doc.id })

      setSuccess(`${doc.tracking_number} received successfully.`)
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to receive document.')
    } finally {
      setReceivingId(null)
    }
  }

  // Change the logged-in user's own password
  async function changePassword(e) {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!currentPw || !newPw || !confirmPw) {
      setError('Please complete all password fields.')
      return
    }

    if (newPw.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }

    if (newPw !== confirmPw) {
      setError('New password and confirmation do not match.')
      return
    }

    if (newPw === currentPw) {
      setError('New password must be different from the current one.')
      return
    }

    setChangingPw(true)

    try {
      await api.post('change_password.php', {
        current_password: currentPw,
        new_password: newPw,
      })

      setSuccess('Password changed successfully.')
      closePasswordPanel()
    } catch (err) {
      setError(err.message || 'Failed to change password.')
    } finally {
      setChangingPw(false)
    }
  }

  function closePasswordPanel() {
    setShowPasswordPanel(false)
    setCurrentPw('')
    setNewPw('')
    setConfirmPw('')
  }

  // Create a staff account (Records Officer only)
  async function createAccount(e) {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (
      !newName.trim() ||
      !newUsername.trim() ||
      !newPassword ||
      !newOfficeId
    ) {
      setError('Please complete all account fields.')
      return
    }

    if (!/^[A-Za-z0-9_.-]{3,50}$/.test(newUsername.trim())) {
      setError(
        'Username must be 3-50 letters, numbers, dots, dashes or underscores.'
      )
      return
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setCreating(true)

    try {
      await api.post('register.php', {
        full_name: newName.trim(),
        username: newUsername.trim(),
        password: newPassword,
        office_id: Number(newOfficeId),
      })

      setSuccess(`Staff account "${newUsername.trim()}" created.`)
      clearAccountForm()
    } catch (err) {
      setError(err.message || 'Failed to create account.')
    } finally {
      setCreating(false)
    }
  }

  function clearAccountForm() {
    setNewName('')
    setNewUsername('')
    setNewPassword('')
    setNewOfficeId('')
  }

  // Show the routing history of one document
  async function openHistory(doc) {
    setHistoryDoc(doc)
    setHistoryRows([])
    setHistoryTotals([])
    setHistoryLoading(true)
    setError('')

    try {
      const result = await api.get(
        `routing.php?document_id=${doc.id}`
      )
      setHistoryRows(result.data || [])
      setHistoryTotals(result.days_by_office || [])
    } catch (err) {
      setError(err.message || 'Unable to load routing history.')
      setHistoryDoc(null)
    } finally {
      setHistoryLoading(false)
    }
  }

  function closeHistory() {
    setHistoryDoc(null)
    setHistoryRows([])
    setHistoryTotals([])
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Today as YYYY-MM-DD in the browser's own time zone.
  function todayIso() {
    return new Date().toLocaleDateString('en-CA')
  }

  // Reload one document and its history after a change.
  async function refreshHistory(doc) {
    try {
      const [rowsResult, docResult] = await Promise.all([
        api.get(`routing.php?document_id=${doc.id}`),
        api.get(`documents.php?id=${doc.id}`),
      ])

      setHistoryRows(rowsResult.data || [])
      setHistoryTotals(rowsResult.days_by_office || [])
      setHistoryDoc(docResult.data || doc)
    } catch (err) {
      setError(err.message || 'Unable to refresh routing history.')
    }
  }

  // Records Officer: correct the remarks of one routing entry
  async function editRemarks(row) {
    const value = window.prompt(
      'Edit the remarks for this entry:',
      row.remarks || ''
    )

    if (value === null) return

    setError('')
    setSuccess('')

    try {
      await api.patch(`routing.php?id=${row.id}`, {
        remarks: value.trim(),
      })

      setSuccess('Remarks updated.')
      await refreshHistory(historyDoc)
    } catch (err) {
      setError(err.message || 'Failed to update remarks.')
      scrollToTop()
    }
  }

  // Records Officer: undo the most recent movement of a document
  async function deleteRoutingEntry(row) {
    const ok = window.confirm(
      'Undo this movement? The document goes back to the previous office.'
    )

    if (!ok) return

    setError('')
    setSuccess('')

    try {
      await api.del(`routing.php?id=${row.id}`)

      setSuccess('Movement undone.')
      await Promise.all([refreshHistory(historyDoc), loadDashboard()])
    } catch (err) {
      setError(err.message || 'Failed to undo the movement.')
      scrollToTop()
    }
  }

  // ----- Edit / delete a document (Records Officer) -----
  function openEdit(doc) {
    setEditDoc(doc)
    setEditTitle(doc.title || '')
    setEditSender(doc.sender || '')
    setEditDate(String(doc.received_date || '').slice(0, 10))
    setError('')
    setSuccess('')
    scrollToTop()
  }

  function closeEdit() {
    setEditDoc(null)
    setEditTitle('')
    setEditSender('')
    setEditDate('')
  }

  async function saveEdit(e) {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!editTitle.trim() || !editSender.trim() || !editDate) {
      setError('Please complete all required fields.')
      return
    }

    setSavingEdit(true)

    try {
      await api.put(`documents.php?id=${editDoc.id}`, {
        title: editTitle.trim(),
        sender: editSender.trim(),
        received_date: editDate,
      })

      setSuccess(`${editDoc.tracking_number} updated.`)
      closeEdit()
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to update document.')
    } finally {
      setSavingEdit(false)
    }
  }

  async function deleteDocument(doc) {
    const ok = window.confirm(
      `Delete ${doc.tracking_number} and its whole routing history? This cannot be undone.`
    )

    if (!ok) return

    setError('')
    setSuccess('')
    setDeletingId(doc.id)

    try {
      await api.del(`documents.php?id=${doc.id}`)

      if (historyDoc && historyDoc.id === doc.id) closeHistory()
      if (editDoc && editDoc.id === doc.id) closeEdit()
      if (forwardDoc && forwardDoc.id === doc.id) closeForward()

      setSuccess(`${doc.tracking_number} deleted.`)
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to delete document.')
      scrollToTop()
    } finally {
      setDeletingId(null)
    }
  }

  // ----- Add / edit / delete an office (Records Officer) -----
  function openOfficeForm(office) {
    setOfficeEditId(office ? office.id : null)
    setOfficeName(office ? office.office_name || '' : '')
    setOfficeLocation(office ? office.location || '' : '')
    setOfficeContact(office ? office.contact_number || '' : '')
    setShowOfficeForm(true)
    setError('')
    setSuccess('')
  }

  function closeOfficeForm() {
    setShowOfficeForm(false)
    setOfficeEditId(null)
    setOfficeName('')
    setOfficeLocation('')
    setOfficeContact('')
  }

  async function saveOffice(e) {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!officeName.trim()) {
      setError('Office name is required.')
      return
    }

    setSavingOffice(true)

    const body = {
      office_name: officeName.trim(),
      location: officeLocation.trim(),
      contact_number: officeContact.trim(),
    }

    try {
      if (officeEditId) {
        await api.put(`offices.php?id=${officeEditId}`, body)
        setSuccess(`Office "${body.office_name}" updated.`)
      } else {
        await api.post('offices.php', body)
        setSuccess(`Office "${body.office_name}" added.`)
      }

      closeOfficeForm()
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to save office.')
    } finally {
      setSavingOffice(false)
    }
  }

  async function deleteOffice(office) {
    const ok = window.confirm(`Delete the office "${office.office_name}"?`)

    if (!ok) return

    setError('')
    setSuccess('')

    try {
      await api.del(`offices.php?id=${office.id}`)

      setSuccess(`Office "${office.office_name}" deleted.`)
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to delete office.')
      scrollToTop()
    }
  }

  function formatDate(value) {
    if (!value) return '\u2013'
    const d = new Date(String(value).replace(' ', 'T'))
    return Number.isNaN(d.getTime()) ? value : d.toLocaleString()
  }

  function parseDate(value) {
    if (!value) return null
    const d = new Date(String(value).replace(' ', 'T'))
    return Number.isNaN(d.getTime()) ? null : d
  }

  // How long a document stayed in the office of one history row.
  // It counts from when the office received it until the next forward
  // (or until now, if the document is still there).
  function timeInOffice(rows, index) {
    const row = rows[index]
    const start = parseDate(row.received_at)

    if (!start) return 'Not yet received'

    const next = rows[index + 1]
    const end = next ? parseDate(next.forwarded_at) : new Date()

    if (!end) return '\u2013'

    const minutes = Math.max(0, Math.round((end - start) / 60000))
    let label

    if (minutes < 60) {
      label = `${minutes} min`
    } else if (minutes < 60 * 24) {
      const hours = Math.round(minutes / 60)
      label = `${hours} hr${hours === 1 ? '' : 's'}`
    } else {
      const days = Math.floor(minutes / (60 * 24))
      label = `${days} day${days === 1 ? '' : 's'}`
    }

    return next ? label : `${label} (still here)`
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  // Open a printable tracking slip for the document in the history panel
  function printSlip() {
    if (!historyDoc) return

    const rowsHtml = historyRows
      .map(
        (r) => `<tr>
          <td>${escapeHtml(r.from_office || 'Outside')}</td>
          <td>${escapeHtml(r.to_office)}</td>
          <td>${escapeHtml(formatDate(r.forwarded_at))}</td>
          <td>${escapeHtml(r.received_at ? formatDate(r.received_at) : 'Waiting')}</td>
          <td>${escapeHtml(r.remarks || '-')}</td>
        </tr>`
      )
      .join('')

    const w = window.open('', '_blank', 'width=760,height=900')

    if (!w) {
      setError('Please allow pop-ups to print the tracking slip.')
      return
    }

    w.document.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Tracking Slip ${escapeHtml(historyDoc.tracking_number)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #1e293b; margin: 32px; }
  h1 { margin: 0; font-size: 24px; color: #102a43; }
  .sub { margin: 4px 0 24px; color: #64748b; font-size: 13px; }
  .tracking { font-size: 28px; font-weight: bold; letter-spacing: 1px;
    border: 2px solid #102a43; padding: 12px 18px; display: inline-block;
    margin-bottom: 24px; }
  dl { display: grid; grid-template-columns: 160px 1fr; gap: 8px 16px;
    margin: 0 0 28px; }
  dt { font-weight: bold; color: #334155; }
  dd { margin: 0; }
  h2 { font-size: 16px; margin: 0 0 8px; color: #102a43; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; }
  th { background: #f1f5f9; }
  .foot { margin-top: 28px; color: #64748b; font-size: 12px; }
</style>
</head>
<body>
  <h1>RutaDocs</h1>
  <p class="sub">Sta. Lumina Municipal Hall &ndash; Document Tracking Slip</p>

  <div class="tracking">${escapeHtml(historyDoc.tracking_number)}</div>

  <dl>
    <dt>Title</dt><dd>${escapeHtml(historyDoc.title)}</dd>
    <dt>Sender</dt><dd>${escapeHtml(historyDoc.sender)}</dd>
    <dt>Date received</dt><dd>${escapeHtml(historyDoc.received_date)}</dd>
    <dt>Current office</dt><dd>${escapeHtml(historyDoc.current_office || 'Not assigned')}</dd>
    <dt>Status</dt><dd>${escapeHtml(statusLabel(historyDoc.status))}</dd>
  </dl>

  <h2>Routing history</h2>
  <table>
    <thead>
      <tr><th>From</th><th>To</th><th>Forwarded</th><th>Received</th><th>Remarks</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <p class="foot">Printed ${escapeHtml(new Date().toLocaleString())}</p>
</body>
</html>`)

    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  function openForward(doc) {
    setForwardDoc(doc)
    setToOfficeId('')
    setRemarks('')
    setError('')
    setSuccess('')
    scrollToTop()
  }

  function closeForward() {
    setForwardDoc(null)
    setToOfficeId('')
    setRemarks('')
  }

  // Forward a document to another office
  async function forwardDocument(e) {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!toOfficeId) {
      setError('Please choose the destination office.')
      return
    }

    const chosen = offices.find((o) => Number(o.id) === Number(toOfficeId))

    if (
      !window.confirm(
        `Forward ${forwardDoc.tracking_number} to ${
          chosen ? chosen.office_name : 'the selected office'
        }? This cannot be undone by the receiving office.`
      )
    ) {
      return
    }

    setForwarding(true)

    try {
      await api.post('routing.php', {
        document_id: forwardDoc.id,
        to_office_id: Number(toOfficeId),
        remarks: remarks.trim(),
      })

      const destination = offices.find(
        (o) => Number(o.id) === Number(toOfficeId)
      )

      setSuccess(
        `${forwardDoc.tracking_number} forwarded to ${
          destination ? destination.office_name : 'the selected office'
        }.`
      )

      closeForward()
      await loadDashboard()
    } catch (err) {
      setError(err.message || 'Failed to forward document.')
    } finally {
      setForwarding(false)
    }
  }

  async function login(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const result = await api.post('login.php', {
        username,
        password,
      })

      if (!result.user) {
        throw new Error('User information was not returned.')
      }

      setUser(result.user)
      setPassword('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Restore the logged-in user when the browser is refreshed.
  async function checkSession() {
    try {
      const result = await api.get('session.php')

      if (result.user) {
        setUser(result.user)
      }
    } catch {
      setUser(null)
    } finally {
      setCheckingSession(false)
    }
  }

  async function logout() {
    try {
      await api.post('logout.php', {})
    } catch {
      // Continue clearing the frontend if logout endpoint is unavailable.
    }

    setUser(null)
    setDocuments([])
    setOffices([])
    setUsername('')
    setPassword('')
    setTitle('')
    setSender('')
    setReceivedDate('')
    closeForward()
    closeHistory()
    closeEdit()
    closeOfficeForm()
    clearAccountForm()
    closePasswordPanel()
    setPage(1)
    setSearch('')
    setStatusFilter('all')
    setError('')
    setSuccess('')
  }

  useEffect(() => {
    checkSession()
  }, [])

  // If the session ends while the app is open, go back to the sign-in page.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
      setDocuments([])
      setOffices([])
      setForwardDoc(null)
      setHistoryDoc(null)
      setHistoryRows([])
      setHistoryTotals([])
      setEditDoc(null)
      setShowOfficeForm(false)
      setShowPasswordPanel(false)
      setSuccess('')
      setError('Your session has expired. Please sign in again.')
    })

    return () => setUnauthorizedHandler(null)
  }, [])

  useEffect(() => {
    if (user) {
      loadDashboard()
    }
  }, [user])

  const searchText = search.trim().toLowerCase()

  const filteredDocuments = documents.filter((doc) => {
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'in_transit'
        ? ['in_transit', 'in_routing'].includes(doc.status)
        : doc.status === statusFilter)

    const matchesSearch =
      !searchText ||
      [doc.tracking_number, doc.title, doc.sender, doc.current_office]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(searchText)
        )

    return matchesStatus && matchesSearch
  })

  const totalPages = Math.max(
    1,
    Math.ceil(filteredDocuments.length / PAGE_SIZE)
  )
  const currentPage = Math.min(page, totalPages)
  const pageStart = (currentPage - 1) * PAGE_SIZE
  const pagedDocuments = filteredDocuments.slice(
    pageStart,
    pageStart + PAGE_SIZE
  )

  const todayLabel = new Date().toLocaleDateString('en-PH', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const roleLabel =
    user && user.role === 'records_officer'
      ? 'Records Officer'
      : user && user.role === 'office_staff'
        ? 'Office Staff'
        : user
          ? user.role
          : ''

  const userOffice = user
    ? offices.find((o) => Number(o.id) === Number(user.office_id))
    : null

  if (checkingSession) {
    return (
      <main style={styles.page}>
        <style>{globalCss}</style>
        <div style={styles.loginCard}>
          <h2 style={styles.loginHeading}>RutaDocs</h2>
          <p style={styles.subtitle}>Checking your session...</p>
        </div>
      </main>
    )
  }

  if (!user) {
    return (
      <main style={styles.loginPage}>
        <style>{globalCss}</style>

        <section style={styles.loginBrand}>
          <div style={styles.sealLarge}>RD</div>
          <p style={styles.republic}>Republic of the Philippines</p>
          <p style={styles.municipality}>Municipality of Sta. Lumina</p>
          <h1 style={styles.loginTitle}>RutaDocs</h1>
          <p style={styles.loginTagline}>
            Office Document Routing System
          </p>
          <p style={styles.loginText}>
            Register, route and track official documents from the
            Records Section to every office that acts on them.
          </p>
        </section>

        <section style={styles.loginFormWrap}>
          <div style={styles.loginCard}>
            <h2 style={styles.loginHeading}>Sign in</h2>
            <p style={styles.subtitle}>
              Use the account issued by the Records Section.
            </p>

            <form onSubmit={login}>
              <label style={styles.label} htmlFor="username">
                Username
              </label>
              <input
                id="username"
                style={styles.input}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                autoComplete="username"
                required
              />

              <label style={styles.label} htmlFor="password">
                Password
              </label>
              <input
                id="password"
                style={styles.input}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />

              {error && <p style={styles.error}>{error}</p>}

              <button style={styles.button} disabled={loading}>
                {loading ? 'Please wait...' : 'Sign in'}
              </button>
            </form>

            <p style={styles.footer}>
              For authorized municipal personnel only.
            </p>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main style={styles.dashboard}>
      <style>{globalCss}</style>

      <div style={styles.topStrip}>
        <span>Republic of the Philippines</span>
        <span>{todayLabel}</span>
      </div>

      <header style={styles.header}>
        <div style={styles.brandRow}>
          <div style={styles.seal}>RD</div>
          <div>
            <h1 style={styles.brand}>RutaDocs</h1>
            <p style={styles.headerSubtitle}>
              Office Document Routing System, Municipality of Sta. Lumina
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            style={styles.logoutButton}
            onClick={() => {
              setError('')
              setSuccess('')
              if (showPasswordPanel) {
                closePasswordPanel()
              } else {
                setShowPasswordPanel(true)
              }
            }}
          >
            Change Password
          </button>

          <button
            style={styles.logoutButton}
            onClick={logout}
          >
            Logout
          </button>
        </div>
      </header>

      <section style={styles.welcome}>
        <h2 style={styles.welcomeTitle}>
          Welcome, {user.full_name || user.username}
        </h2>
        <p style={styles.welcomeMeta}>
          {roleLabel}
          {userOffice ? `, ${userOffice.office_name}` : ''}
        </p>
      </section>

      {error && (
        <p style={{
          ...styles.error,
          margin: '20px auto 0',
          width: '90%',
          maxWidth: '1200px',
          boxSizing: 'border-box',
        }}>
          {error}
        </p>
      )}

      {success && (
        <p style={{
          ...styles.success,
          margin: '20px auto 0',
          width: '90%',
          maxWidth: '1200px',
          boxSizing: 'border-box',
        }}>
          {success}
        </p>
      )}

      {/* Change Password Panel */}
      {showPasswordPanel && (
        <section style={styles.panel}>
          <h2 style={styles.panelHeading}>Change Password</h2>
          <p style={styles.formSubtitle}>
            Choose a new password for your account.
          </p>

          <form
            onSubmit={changePassword}
            autoComplete="off"
          >
            <div style={{ ...styles.formGrid, marginTop: '18px' }}>
              <div>
                <label style={styles.label}>
                  Current Password *
                </label>
                <input
                  style={styles.formInput}
                  type="password"
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  disabled={changingPw}
                  autoComplete="current-password"
                />
              </div>

              <div>
                <label style={styles.label}>
                  New Password *
                </label>
                <input
                  style={styles.formInput}
                  type="password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  placeholder="At least 8 characters"
                  disabled={changingPw}
                  autoComplete="new-password"
                />
              </div>

              <div>
                <label style={styles.label}>
                  Confirm New Password *
                </label>
                <input
                  style={styles.formInput}
                  type="password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  disabled={changingPw}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div style={styles.formActions}>
              <button
                type="submit"
                style={{
                  ...styles.button,
                  ...styles.addButton,
                  opacity: changingPw ? 0.7 : 1,
                }}
                disabled={changingPw}
              >
                {changingPw ? 'Saving...' : 'Save New Password'}
              </button>

              <button
                type="button"
                style={styles.clearButton}
                disabled={changingPw}
                onClick={closePasswordPanel}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Dashboard Statistics */}
      <section style={styles.stats}>
        <div className="rd-stat" style={styles.statCard}>
          <span>Total Documents</span>
          <strong>{documents.length}</strong>
        </div>

        <div className="rd-stat" style={styles.statCard}>
          <span>Total Offices</span>
          <strong>{offices.length}</strong>
        </div>

        <div className="rd-stat" style={styles.statCard}>
          <span>In Routing</span>
          <strong>
            {documents.filter((d) =>
              ['in_routing', 'in_transit'].includes(d.status)
            ).length}
          </strong>
        </div>
      </section>

      {/* Add New Document Form (Records Officers only) */}
      {user.role === 'records_officer' && (
      <section style={styles.panel}>
        <div style={styles.formHeader}>
          <div>
            <h2 style={styles.panelHeading}>
              Add New Document
            </h2>
            <p style={styles.formSubtitle}>
              Register a new incoming document.
            </p>
          </div>

          <span style={styles.requiredText}>
            * Required fields
          </span>
        </div>

        <form onSubmit={addDocument}>
          <div style={styles.formGrid}>

            <div>
              <label style={styles.label}>
                Document Title *
              </label>

              <input
                style={styles.formInput}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter document title"
                required
                disabled={submitting}
              />
            </div>

            <div>
              <label style={styles.label}>
                Sender *
              </label>

              <input
                style={styles.formInput}
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                placeholder="Enter sender name"
                required
                disabled={submitting}
              />
            </div>

            <div>
              <label style={styles.label}>
                Received Date *
              </label>

              <input
                style={styles.formInput}
                type="date"
                max={todayIso()}
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                required
                disabled={submitting}
              />
            </div>

          </div>

          <div style={styles.formActions}>
            <button
              type="submit"
              style={{
                ...styles.button,
                ...styles.addButton,
                opacity: submitting ? 0.7 : 1,
              }}
              disabled={submitting}
            >
              {submitting
                ? 'Registering Document...'
                : '+ Register Document'}
            </button>

            <button
              type="button"
              style={styles.clearButton}
              disabled={submitting}
              onClick={() => {
                setTitle('')
                setSender('')
                setReceivedDate('')
                setError('')
                setSuccess('')
              }}
            >
              Clear Form
            </button>
          </div>
        </form>
      </section>
      )}

      {/* Create Staff Account (Records Officers only) */}
      {user.role === 'records_officer' && (
        <section style={styles.panel}>
          <div style={styles.formHeader}>
            <div>
              <h2 style={styles.panelHeading}>
                Create Staff Account
              </h2>
              <p style={styles.formSubtitle}>
                Add an office staff member who can receive and forward
                documents.
              </p>
            </div>

            <span style={styles.requiredText}>
              * Required fields
            </span>
          </div>

          <form onSubmit={createAccount} autoComplete="off">
            <div style={styles.formGrid}>
              <div>
                <label style={styles.label}>Full Name *</label>
                <input
                  style={styles.formInput}
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Enter full name"
                  disabled={creating}
                  autoComplete="off"
                />
              </div>

              <div>
                <label style={styles.label}>Username *</label>
                <input
                  style={styles.formInput}
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Letters, numbers, . _ -"
                  disabled={creating}
                  autoComplete="off"
                />
              </div>

              <div>
                <label style={styles.label}>Password *</label>
                <input
                  style={styles.formInput}
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  disabled={creating}
                  autoComplete="new-password"
                />
              </div>

              <div>
                <label style={styles.label}>Office *</label>
                <select
                  style={styles.formInput}
                  value={newOfficeId}
                  onChange={(e) => setNewOfficeId(e.target.value)}
                  disabled={creating}
                >
                  <option value="">Select an office</option>
                  {offices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.office_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={styles.formActions}>
              <button
                type="submit"
                style={{
                  ...styles.button,
                  ...styles.addButton,
                  opacity: creating ? 0.7 : 1,
                }}
                disabled={creating}
              >
                {creating ? 'Creating Account...' : '+ Create Account'}
              </button>

              <button
                type="button"
                style={styles.clearButton}
                disabled={creating}
                onClick={clearAccountForm}
              >
                Clear Form
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Edit Document Panel (Records Officers only) */}
      {editDoc && user.role === 'records_officer' && (
        <section style={styles.panel}>
          <h2 style={styles.panelHeading}>Edit Document</h2>
          <p style={styles.formSubtitle}>
            {editDoc.tracking_number}
          </p>

          <form onSubmit={saveEdit}>
            <div style={{ ...styles.formGrid, marginTop: '18px' }}>
              <div>
                <label style={styles.label}>Document Title *</label>
                <input
                  style={styles.formInput}
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  maxLength={200}
                  required
                  disabled={savingEdit}
                />
              </div>

              <div>
                <label style={styles.label}>Sender *</label>
                <input
                  style={styles.formInput}
                  type="text"
                  value={editSender}
                  onChange={(e) => setEditSender(e.target.value)}
                  maxLength={120}
                  required
                  disabled={savingEdit}
                />
              </div>

              <div>
                <label style={styles.label}>Received Date *</label>
                <input
                  style={styles.formInput}
                  type="date"
                  max={todayIso()}
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                  disabled={savingEdit}
                />
              </div>
            </div>

            <div style={styles.formActions}>
              <button
                type="submit"
                style={{
                  ...styles.button,
                  ...styles.addButton,
                  opacity: savingEdit ? 0.7 : 1,
                }}
                disabled={savingEdit}
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>

              <button
                type="button"
                style={styles.clearButton}
                disabled={savingEdit}
                onClick={closeEdit}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Forward Document Panel */}
      {forwardDoc && (
        <section style={styles.panel}>
          <h2 style={styles.panelHeading}>Forward Document</h2>
          <p style={styles.formSubtitle}>
            {forwardDoc.tracking_number} &ndash; {forwardDoc.title}
          </p>

          <form onSubmit={forwardDocument}>
            <div style={{ ...styles.formGrid, marginTop: '18px' }}>
              <div>
                <label style={styles.label}>
                  Destination Office *
                </label>

                <select
                  style={styles.formInput}
                  value={toOfficeId}
                  onChange={(e) => setToOfficeId(e.target.value)}
                  required
                  disabled={forwarding}
                >
                  <option value="">Select an office</option>
                  {offices
                    .filter(
                      (o) => Number(o.id) !== Number(user.office_id)
                    )
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.office_name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label style={styles.label}>Remarks</label>

                <input
                  style={styles.formInput}
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional note for the next office"
                  disabled={forwarding}
                />
              </div>
            </div>

            <div style={styles.formActions}>
              <button
                type="submit"
                style={{
                  ...styles.button,
                  ...styles.addButton,
                  opacity: forwarding ? 0.7 : 1,
                }}
                disabled={forwarding}
              >
                {forwarding ? 'Forwarding...' : 'Forward Document'}
              </button>

              <button
                type="button"
                style={styles.clearButton}
                disabled={forwarding}
                onClick={closeForward}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Routing History Panel */}
      {historyDoc && (
        <section style={styles.panel}>
          <div style={styles.formHeader}>
            <div>
              <h2 style={styles.panelHeading}>Routing History</h2>
              <p style={styles.formSubtitle}>
                {historyDoc.tracking_number} &ndash; {historyDoc.title}
              </p>
            </div>

            <div style={styles.headerActions}>
              <button
                type="button"
                style={styles.actionButton}
                disabled={historyLoading}
                onClick={printSlip}
              >
                Print Slip
              </button>

              <button
                type="button"
                style={styles.clearButton}
                onClick={closeHistory}
              >
                Close
              </button>
            </div>
          </div>

          {historyLoading ? (
            <p>Loading history...</p>
          ) : historyRows.length === 0 ? (
            <p>
              No routing history yet. It starts when this document is
              first forwarded.
            </p>
          ) : (
            <div style={styles.tableWrap}>
              <table className="rd-table" style={styles.table}>
                <thead>
                  <tr>
                    <th>From</th>
                    <th>To</th>
                    <th>Forwarded</th>
                    <th>Received</th>
                    <th>Time in Office</th>
                    <th>Remarks</th>
                    <th>Processed By</th>
                    {user.role === 'records_officer' && <th>Actions</th>}
                  </tr>
                </thead>

                <tbody>
                  {historyRows.map((row, index) => (
                    <tr key={row.id}>
                      <td>{row.from_office || 'Outside'}</td>
                      <td>{row.to_office}</td>
                      <td>{formatDate(row.forwarded_at)}</td>
                      <td>
                        {row.received_at
                          ? formatDate(row.received_at)
                          : 'Waiting'}
                      </td>
                      <td>{timeInOffice(historyRows, index)}</td>
                      <td>{row.remarks || '\u2013'}</td>
                      <td>{row.processed_by_name || '\u2013'}</td>
                      {user.role === 'records_officer' && (
                        <td>
                          <div style={styles.actionGroup}>
                            <button
                              type="button"
                              style={styles.historyButton}
                              onClick={() => editRemarks(row)}
                            >
                              Edit Remarks
                            </button>

                            {index === historyRows.length - 1 &&
                              row.from_office_id !== null && (
                                <button
                                  type="button"
                                  style={styles.dangerButton}
                                  onClick={() => deleteRoutingEntry(row)}
                                >
                                  Undo
                                </button>
                              )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!historyLoading && historyTotals.length > 0 && (
            <div style={styles.totalsBox}>
              <strong>Days spent in each office</strong>
              <ul style={styles.totalsList}>
                {historyTotals.map((t) => (
                  <li key={t.office_id}>
                    {t.office_name}: {t.days}{' '}
                    {Number(t.days) === 1 ? 'day' : 'days'}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Document Records Table */}
      <section style={styles.panel}>
        <h2 style={styles.panelHeading}>Document Records</h2>

        <div style={styles.filterBar}>
          <input
            style={{ ...styles.formInput, ...styles.searchInput }}
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search by tracking number, title, sender or office"
          />

          <select
            style={{ ...styles.formInput, ...styles.statusSelect }}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_transit">In transit</option>
            <option value="received">Received</option>
          </select>

          {(search || statusFilter !== 'all') && (
            <button
              type="button"
              style={styles.clearButton}
              onClick={() => {
                setSearch('')
                setStatusFilter('all')
                setPage(1)
              }}
            >
              Clear Filters
            </button>
          )}
        </div>

        {!loading && documents.length > 0 && (
          <p style={styles.resultCount}>
            {filteredDocuments.length === 0
              ? `No matches among ${documents.length} documents`
              : `Showing ${pageStart + 1}-${Math.min(
                  pageStart + PAGE_SIZE,
                  filteredDocuments.length
                )} of ${filteredDocuments.length} documents${
                  filteredDocuments.length !== documents.length
                    ? ` (filtered from ${documents.length})`
                    : ''
                }`}
          </p>
        )}

        {loading ? (
          <p>Loading documents...</p>
        ) : documents.length === 0 ? (
          <p>No documents found.</p>
        ) : filteredDocuments.length === 0 ? (
          <p>No documents match your search.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table className="rd-table" style={styles.table}>
              <thead>
                <tr>
                  <th>Tracking Number</th>
                  <th>Title</th>
                  <th>Sender</th>
                  <th>Current Office</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {pagedDocuments.map((doc) => (
                  <tr key={doc.id}>
                    <td>{doc.tracking_number}</td>
                    <td>{doc.title}</td>
                    <td>{doc.sender}</td>
                    <td>
                      {doc.current_office || 'Not assigned'}
                    </td>
                    <td>
                      <span
                        style={{
                          ...styles.status,
                          ...statusColors(doc.status),
                        }}
                      >
                        {statusLabel(doc.status)}
                      </span>
                    </td>
                    <td>
                      <div style={styles.actionGroup}>
                      {canForward(doc) ? (
                        <button
                          style={styles.actionButton}
                          onClick={() => openForward(doc)}
                        >
                          Forward
                        </button>
                      ) : canReceive(doc) ? (
                        <button
                          style={{
                            ...styles.actionButton,
                            ...styles.receiveButton,
                            opacity: receivingId === doc.id ? 0.7 : 1,
                          }}
                          disabled={receivingId === doc.id}
                          onClick={() => receiveDocument(doc)}
                        >
                          {receivingId === doc.id
                            ? 'Receiving...'
                            : 'Receive'}
                        </button>
                      ) : null}

                      <button
                        style={styles.historyButton}
                        onClick={() => openHistory(doc)}
                      >
                        History
                      </button>

                      {user.role === 'records_officer' && (
                        <>
                          <button
                            style={styles.historyButton}
                            onClick={() => openEdit(doc)}
                          >
                            Edit
                          </button>

                          <button
                            style={{
                              ...styles.dangerButton,
                              opacity: deletingId === doc.id ? 0.7 : 1,
                            }}
                            disabled={deletingId === doc.id}
                            onClick={() => deleteDocument(doc)}
                          >
                            {deletingId === doc.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </>
                      )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredDocuments.length > PAGE_SIZE && (
          <div style={styles.pagination}>
            <button
              type="button"
              style={{
                ...styles.clearButton,
                opacity: currentPage === 1 ? 0.5 : 1,
              }}
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </button>

            <span style={styles.pageInfo}>
              Page {currentPage} of {totalPages}
            </span>

            <button
              type="button"
              style={{
                ...styles.clearButton,
                opacity: currentPage === totalPages ? 0.5 : 1,
              }}
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>

      {/* Office Directory */}
      <section style={styles.panel}>
        <div style={styles.formHeader}>
          <div>
            <h2 style={styles.panelHeading}>Office Directory</h2>
            {user.role === 'records_officer' && (
              <p style={styles.formSubtitle}>
                Add, edit or remove the offices documents can be routed to.
              </p>
            )}
          </div>

          {user.role === 'records_officer' && !showOfficeForm && (
            <button
              type="button"
              style={styles.actionButton}
              onClick={() => openOfficeForm(null)}
            >
              + Add Office
            </button>
          )}
        </div>

        {showOfficeForm && user.role === 'records_officer' && (
          <form onSubmit={saveOffice} style={{ marginTop: '16px' }}>
            <h3 style={styles.officeName}>
              {officeEditId ? 'Edit Office' : 'Add Office'}
            </h3>

            <div style={styles.formGrid}>
              <div>
                <label style={styles.label}>Office Name *</label>
                <input
                  style={styles.formInput}
                  type="text"
                  value={officeName}
                  onChange={(e) => setOfficeName(e.target.value)}
                  maxLength={100}
                  required
                  disabled={savingOffice}
                />
              </div>

              <div>
                <label style={styles.label}>Location</label>
                <input
                  style={styles.formInput}
                  type="text"
                  value={officeLocation}
                  onChange={(e) => setOfficeLocation(e.target.value)}
                  maxLength={150}
                  disabled={savingOffice}
                />
              </div>

              <div>
                <label style={styles.label}>Contact Number</label>
                <input
                  style={styles.formInput}
                  type="text"
                  value={officeContact}
                  onChange={(e) => setOfficeContact(e.target.value)}
                  maxLength={30}
                  disabled={savingOffice}
                />
              </div>
            </div>

            <div style={styles.formActions}>
              <button
                type="submit"
                style={{
                  ...styles.button,
                  ...styles.addButton,
                  opacity: savingOffice ? 0.7 : 1,
                }}
                disabled={savingOffice}
              >
                {savingOffice ? 'Saving...' : 'Save Office'}
              </button>

              <button
                type="button"
                style={styles.clearButton}
                disabled={savingOffice}
                onClick={closeOfficeForm}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {offices.length === 0 ? (
          <p>No offices found.</p>
        ) : (
          <div style={styles.officeGrid}>
            {offices.map((office) => (
              <div
                style={styles.officeCard}
                key={office.id}
              >
                <strong style={styles.officeName}>
                  {office.office_name}
                </strong>
                <p style={styles.officeText}>
                  {office.location || 'No location provided'}
                </p>
                {office.contact_number && (
                  <p style={styles.officeText}>
                    Tel. {office.contact_number}
                  </p>
                )}

                {user.role === 'records_officer' && (
                  <div style={{ ...styles.actionGroup, marginTop: '10px' }}>
                    <button
                      type="button"
                      style={styles.historyButton}
                      onClick={() => openOfficeForm(office)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      style={styles.dangerButton}
                      onClick={() => deleteOffice(office)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <footer style={styles.siteFooter}>
        <p style={styles.footerLine}>
          RutaDocs Office Document Routing System
        </p>
        <p style={styles.footerLine}>
          Municipality of Sta. Lumina. For official use only.
        </p>
      </footer>
    </main>
  )
}

const SERIF = 'Georgia, "Times New Roman", serif'
const SANS = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

// Rules that inline styles cannot express: table styling,
// hover and keyboard focus states.
const globalCss = `
  .rd-table { width: 100%; border-collapse: collapse; font-size: 14px; }
  .rd-table th {
    background: #0b2a5b; color: #ffffff; text-align: left;
    padding: 11px 12px; font-size: 13px; font-weight: 600;
    border: 1px solid #0b2a5b; white-space: nowrap;
  }
  .rd-table td {
    padding: 11px 12px; border: 1px solid #d5dbe6; vertical-align: middle;
  }
  .rd-table tbody tr:nth-child(even) { background: #f6f8fc; }
  .rd-table tbody tr:hover { background: #eaf0fb; }
  .rd-stat strong {
    font-family: ${SERIF}; font-size: 32px; color: #0b2a5b; font-weight: 700;
  }
  button, input, select { font-family: inherit; }
  button:not(:disabled):hover { filter: brightness(1.12); }
  button:disabled { cursor: not-allowed; }
  button:focus-visible, input:focus-visible, select:focus-visible {
    outline: 3px solid #f2c230; outline-offset: 2px;
  }
`

const PAGE_SIZE = 10

function statusLabel(status) {
  const labels = {
    pending: 'Pending',
    in_transit: 'In transit',
    in_routing: 'In transit',
    received: 'Received',
  }
  return labels[status] || status
}

function statusColors(status) {
  const colors = {
    pending: {
      background: '#fff4d6',
      color: '#7a5a00',
      border: '1px solid #ecd48a',
    },
    in_transit: {
      background: '#e3ecfb',
      color: '#0b3a8a',
      border: '1px solid #b7cbf0',
    },
    in_routing: {
      background: '#e3ecfb',
      color: '#0b3a8a',
      border: '1px solid #b7cbf0',
    },
    received: {
      background: '#e1f3e6',
      color: '#1d5a30',
      border: '1px solid #a9d7b7',
    },
  }
  return (
    colors[status] || {
      background: '#e2e8f0',
      color: '#334155',
      border: '1px solid #cbd5e1',
    }
  )
}

const NAVY = '#0b2a5b'
const NAVY_DARK = '#071d42'
const GOLD = '#f2c230'
const LINE = '#d5dbe6'
const MUTED = '#5a6678'
const INK = '#1c2433'

const styles = {
  // ----- sign-in screen -----
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f3f5f9',
    padding: '20px',
    fontFamily: SANS,
  },

  loginPage: {
    minHeight: '100vh',
    display: 'flex',
    flexWrap: 'wrap',
    fontFamily: SANS,
  },

  loginBrand: {
    flex: '1 1 420px',
    background: NAVY,
    color: '#ffffff',
    padding: '56px 6%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    boxSizing: 'border-box',
  },

  loginFormWrap: {
    flex: '1 1 420px',
    background: '#f3f5f9',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 5%',
    boxSizing: 'border-box',
  },

  loginCard: {
    width: '100%',
    maxWidth: '420px',
    background: '#ffffff',
    padding: '36px',
    border: `1px solid ${LINE}`,
    borderTop: `4px solid ${NAVY}`,
    borderRadius: '4px',
    boxShadow: '0 4px 16px rgba(11, 42, 91, 0.08)',
    boxSizing: 'border-box',
  },

  sealLarge: {
    width: '96px',
    height: '96px',
    borderRadius: '50%',
    background: NAVY,
    color: GOLD,
    border: `4px double ${GOLD}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: SERIF,
    fontWeight: 'bold',
    fontSize: '34px',
    marginBottom: '22px',
    boxSizing: 'border-box',
  },

  republic: {
    margin: 0,
    fontSize: '13px',
    color: '#c9d4ea',
  },

  municipality: {
    margin: '4px 0 26px',
    fontFamily: SERIF,
    fontSize: '20px',
    color: '#ffffff',
  },

  loginTitle: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: '44px',
    color: '#ffffff',
  },

  loginTagline: {
    margin: '6px 0 0',
    color: GOLD,
    fontSize: '16px',
    fontWeight: 600,
  },

  loginText: {
    margin: '24px 0 0',
    maxWidth: '420px',
    lineHeight: 1.6,
    color: '#c9d4ea',
    fontSize: '15px',
  },

  loginHeading: {
    margin: '0 0 6px',
    fontFamily: SERIF,
    fontSize: '26px',
    color: NAVY,
  },

  subtitle: {
    margin: '0 0 24px',
    color: MUTED,
    fontSize: '14px',
  },

  label: {
    display: 'block',
    fontWeight: 600,
    fontSize: '14px',
    marginBottom: '6px',
    color: INK,
  },

  input: {
    width: '100%',
    padding: '11px 12px',
    border: '1px solid #aab4c5',
    borderRadius: '4px',
    marginBottom: '18px',
    boxSizing: 'border-box',
    fontSize: '15px',
    background: '#ffffff',
    color: INK,
  },

  button: {
    width: '100%',
    padding: '12px 18px',
    background: NAVY,
    color: '#ffffff',
    border: `1px solid ${NAVY}`,
    borderRadius: '4px',
    fontWeight: 600,
    fontSize: '15px',
    cursor: 'pointer',
  },

  footer: {
    textAlign: 'center',
    color: MUTED,
    fontSize: '12px',
    marginTop: '22px',
  },

  // ----- dashboard shell -----
  dashboard: {
    minHeight: '100vh',
    background: '#f3f5f9',
    fontFamily: SANS,
    color: INK,
  },

  topStrip: {
    background: NAVY_DARK,
    color: '#c9d4ea',
    fontSize: '12px',
    padding: '6px 5%',
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '8px',
  },

  header: {
    background: NAVY,
    color: '#ffffff',
    padding: '16px 5%',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    borderBottom: `4px solid ${GOLD}`,
  },

  brandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },

  seal: {
    width: '46px',
    height: '46px',
    borderRadius: '50%',
    background: NAVY,
    color: GOLD,
    border: `3px double ${GOLD}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: SERIF,
    fontWeight: 'bold',
    fontSize: '16px',
    flexShrink: 0,
    boxSizing: 'border-box',
  },

  brand: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: '26px',
  },

  headerSubtitle: {
    margin: '3px 0 0',
    color: '#c9d4ea',
    fontSize: '13px',
  },

  headerActions: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
  },

  logoutButton: {
    padding: '9px 16px',
    background: 'transparent',
    color: '#ffffff',
    border: '1px solid rgba(255, 255, 255, 0.6)',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '14px',
  },

  welcome: {
    background: '#ffffff',
    borderBottom: `1px solid ${LINE}`,
    padding: '20px 5%',
  },

  welcomeTitle: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: '22px',
    color: NAVY,
  },

  welcomeMeta: {
    margin: '6px 0 0',
    color: MUTED,
    fontSize: '14px',
  },

  stats: {
    width: '90%',
    maxWidth: '1200px',
    margin: '24px auto 0',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
  },

  statCard: {
    background: '#ffffff',
    border: `1px solid ${LINE}`,
    borderLeft: `5px solid ${NAVY}`,
    borderRadius: '4px',
    padding: '16px 18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    color: MUTED,
    fontSize: '14px',
  },

  panel: {
    width: '90%',
    maxWidth: '1200px',
    margin: '24px auto',
    padding: '22px 24px',
    background: '#ffffff',
    border: `1px solid ${LINE}`,
    borderTop: `3px solid ${NAVY}`,
    borderRadius: '4px',
    boxSizing: 'border-box',
    overflow: 'hidden',
  },

  panelHeading: {
    margin: '0 0 4px',
    fontFamily: SERIF,
    fontSize: '20px',
    color: NAVY,
  },

  formHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    paddingBottom: '14px',
    marginBottom: '20px',
    borderBottom: '1px solid #e3e8f0',
  },

  formSubtitle: {
    color: MUTED,
    fontSize: '14px',
    margin: 0,
  },

  requiredText: {
    color: MUTED,
    fontSize: '12px',
  },

  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '18px',
  },

  formInput: {
    width: '100%',
    padding: '11px 12px',
    border: '1px solid #aab4c5',
    borderRadius: '4px',
    boxSizing: 'border-box',
    fontSize: '14px',
    background: '#ffffff',
    color: INK,
  },

  formActions: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    marginTop: '22px',
  },

  addButton: {
    width: 'auto',
    minWidth: '190px',
  },

  clearButton: {
    padding: '12px 18px',
    background: '#ffffff',
    color: '#334155',
    border: '1px solid #aab4c5',
    borderRadius: '4px',
    fontWeight: 600,
    fontSize: '14px',
    cursor: 'pointer',
  },

  success: {
    color: '#1e5b2f',
    background: '#e7f4ea',
    borderLeft: '4px solid #2f8f4e',
    padding: '12px 14px',
    borderRadius: '3px',
  },

  error: {
    color: '#8a1c1c',
    background: '#fdecea',
    borderLeft: '4px solid #b3202e',
    padding: '12px 14px',
    borderRadius: '3px',
    marginBottom: '16px',
  },

  tableWrap: {
    overflowX: 'auto',
  },

  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
    fontSize: '14px',
  },

  status: {
    padding: '3px 10px',
    borderRadius: '3px',
    fontSize: '12px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    display: 'inline-block',
  },

  actionGroup: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
  },

  actionButton: {
    padding: '6px 12px',
    background: NAVY,
    color: '#ffffff',
    border: `1px solid ${NAVY}`,
    borderRadius: '3px',
    fontWeight: 600,
    fontSize: '13px',
    cursor: 'pointer',
  },

  receiveButton: {
    background: '#1f6f3a',
    border: '1px solid #1f6f3a',
  },

  historyButton: {
    padding: '6px 12px',
    background: '#ffffff',
    color: NAVY,
    border: `1px solid ${NAVY}`,
    borderRadius: '3px',
    fontWeight: 600,
    fontSize: '13px',
    cursor: 'pointer',
  },

  dangerButton: {
    padding: '6px 12px',
    background: '#ffffff',
    color: '#a32121',
    border: '1px solid #a32121',
    borderRadius: '3px',
    fontWeight: 600,
    fontSize: '13px',
    cursor: 'pointer',
  },

  totalsBox: {
    marginTop: '16px',
    padding: '12px 16px',
    border: `1px solid ${LINE}`,
    borderLeft: `4px solid ${GOLD}`,
    borderRadius: '4px',
    background: '#fbfcfe',
    color: INK,
    fontSize: '14px',
  },

  totalsList: {
    margin: '8px 0 0',
    paddingLeft: '20px',
  },

  filterBar: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '12px',
    alignItems: 'center',
    margin: '16px 0 12px',
  },

  searchInput: {
    flex: '1 1 280px',
    width: 'auto',
  },

  statusSelect: {
    flex: '0 0 180px',
    width: 'auto',
  },

  resultCount: {
    margin: '0 0 12px',
    color: MUTED,
    fontSize: '13px',
  },

  pagination: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '16px',
    marginTop: '18px',
    flexWrap: 'wrap',
  },

  pageInfo: {
    color: '#475569',
    fontSize: '14px',
  },

  officeGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '14px',
    marginTop: '16px',
  },

  officeCard: {
    padding: '14px 16px',
    border: `1px solid ${LINE}`,
    borderLeft: `4px solid ${GOLD}`,
    borderRadius: '4px',
    background: '#fbfcfe',
  },

  officeName: {
    color: NAVY,
    fontFamily: SERIF,
    fontSize: '16px',
  },

  officeText: {
    margin: '6px 0 0',
    color: MUTED,
    fontSize: '13px',
  },

  siteFooter: {
    background: NAVY_DARK,
    borderTop: `4px solid ${GOLD}`,
    color: '#c9d4ea',
    textAlign: 'center',
    padding: '22px 5%',
    fontSize: '13px',
    marginTop: '32px',
  },

  footerLine: {
    margin: '4px 0 0',
  },
}
