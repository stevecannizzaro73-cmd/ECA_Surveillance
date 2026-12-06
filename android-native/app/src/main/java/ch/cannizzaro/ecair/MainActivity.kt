package ch.cannizzaro.ecair

import android.app.Application
import android.os.Bundle
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Image
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import kotlinx.coroutines.delay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.serialization.Serializable
import kotlinx.serialization.Transient

@Serializable
data class Intervention(
    val address: String = "",
    val chief: String = "",
    val supervisor: String = "",
    val sae: String = ""
)

@Serializable
data class JournalEntry(
    val alert: Alert,
    val timestamp: Long = System.currentTimeMillis(),
    val validatedAt: Long? = null,
    val controls: List<PressureControl> = emptyList()
)

@Serializable
data class PressureControl(val timestamp: Long, val people: List<Person>)

@Serializable
data class ScreenState(
    val teams: List<Team> = listOf(Team()),
    val intervention: Intervention = Intervention(),
    val namesRequired: Boolean = false,
    val soundEnabled: Boolean = true,
    val vibrationEnabled: Boolean = false,
    val flashEnabled: Boolean = false,
    val alert: Alert? = null,
    val journal: List<JournalEntry> = emptyList(),
    @Transient val now: Long = SystemClock.elapsedRealtime(),
    val interrupted: Boolean = false,
    val signalsMuted: Boolean = false,
    val notificationsRequested: Boolean = false,
    @Transient val storageError: Boolean = false,
    @Transient val serviceRunning: Boolean = false
)

class SurveillanceViewModel(application: Application) : AndroidViewModel(application) {
    private val store = SurveillanceStore(application)
    private val mutableReady = MutableStateFlow(false)
    val ready = mutableReady.asStateFlow()
    private val mutable = MutableStateFlow(ScreenState())
    val state = mutable.asStateFlow()

    init {
        viewModelScope.launch {
            try {
                store.read()?.let { mutable.value = it }
            } catch (_: java.io.IOException) {
                mutable.update { it.copy(storageError = true) }
                return@launch
            } catch (_: kotlinx.serialization.SerializationException) {
                mutable.update { it.copy(storageError = true) }
                return@launch
            }
            mutableReady.value = true
            state.map { it.copy(now = 0, storageError = false, serviceRunning = false) }.distinctUntilChanged().collect { snapshot ->
                try {
                    store.write(snapshot.copy(now = state.value.now))
                    mutable.update { it.copy(storageError = false) }
                } catch (_: java.io.IOException) {
                    mutable.update { it.copy(storageError = true) }
                }
            }
        }
        viewModelScope.launch {
            state.map { screen -> screen.teams.any { it.status == Status.ACTIVE } }
                .distinctUntilChanged().collectLatest { active ->
                    if (active) while (true) {
                        delay(250)
                        mutable.update { evaluate(it, SystemClock.elapsedRealtime()) }
                    }
                }
        }
    }

    private fun evaluate(state: ScreenState, now: Long): ScreenState {
        val alert = if (state.alert == null) nextAlert(state.teams, now) else null
        return if (alert == null) state.copy(now = now) else state.copy(
            now = now,
            alert = alert,
            signalsMuted = false,
            teams = state.teams.map { team ->
                if (team.id == alert.teamId) team.copy(triggered = team.triggered + alert.key) else team
            },
            journal = listOf(JournalEntry(alert)) + state.journal
        )
    }

    fun editTeam(id: String, edit: (Team) -> Team) = mutable.update { state ->
        evaluate(state.copy(teams = state.teams.map { if (it.id == id) edit(it) else it }), SystemClock.elapsedRealtime())
    }

    fun editIntervention(edit: (Intervention) -> Intervention) =
        mutable.update { it.copy(intervention = edit(it.intervention)) }

    fun addTeam() = mutable.update { state ->
        val label = (1..Int.MAX_VALUE).asSequence()
            .map { "Équipe " + if (it <= 26) ('A' + (it - 1)).toString() else it.toString() }
            .first { candidate -> state.teams.none { it.label == candidate } }
        state.copy(teams = state.teams + Team(label = label))
    }

    fun removeTeam(id: String) = mutable.update { state ->
        state.copy(teams = state.teams.filterNot { it.id == id && it.status == Status.READY })
    }

    fun acknowledge() = mutable.update { state ->
        val active = state.alert ?: return@update state
        val timestamp = System.currentTimeMillis()
        val team = state.teams.firstOrNull { it.id == active.teamId }
        val updated = state.copy(alert = null, journal = state.journal.map { entry ->
            if (entry.alert == active && entry.validatedAt == null) {
                entry.copy(validatedAt = timestamp, controls = listOfNotNull(team?.let { PressureControl(timestamp, it.people) }))
            } else entry
        })
        evaluate(updated, SystemClock.elapsedRealtime())
    }

    fun recordPressure(team: Team) = mutable.update { state ->
        val timestamp = System.currentTimeMillis()
        val alert = Alert(team.id, team.label, "manual-$timestamp", AlertType.TIME, "Contrôle pression manuel")
        state.copy(journal = listOf(JournalEntry(alert, timestamp, timestamp, listOf(PressureControl(timestamp, team.people)))) + state.journal)
    }
    fun enableSound(value: Boolean) = mutable.update { it.copy(soundEnabled = value) }
    fun enableVibration(value: Boolean) = mutable.update { it.copy(vibrationEnabled = value) }
    fun setServiceRunning(value: Boolean) = mutable.update { it.copy(serviceRunning = value) }
    fun markNotificationsRequested() = mutable.update { it.copy(notificationsRequested = true) }
    fun silence() = mutable.update { it.copy(signalsMuted = true) }
    fun enableFlash(value: Boolean) = mutable.update { it.copy(flashEnabled = value) }
    fun reset() = mutable.update { ScreenState(notificationsRequested = it.notificationsRequested) }
    fun dismissInterruption() = mutable.update { it.copy(interrupted = false) }
    fun requireNames(value: Boolean) = mutable.update { it.copy(namesRequired = value) }
}

class ECAirApplication : Application(), ViewModelStoreOwner {
    override val viewModelStore = ViewModelStore()
    val surveillance by lazy {
        ViewModelProvider(this, ViewModelProvider.AndroidViewModelFactory.getInstance(this))[SurveillanceViewModel::class.java]
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MaterialTheme(colorScheme = lightColorScheme(primary = Color(0xFFE2001A))) {
                SurveillanceApp((application as ECAirApplication).surveillance)
            }
        }
    }
}

private val destinations = listOf("Équipes", "Surveillance", "Alertes", "Réglages")

@Composable
private fun SurveillanceApp(model: SurveillanceViewModel) {
    val state by model.state.collectAsStateWithLifecycle()
    val ready by model.ready.collectAsStateWithLifecycle()
    if (!ready) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            if (state.storageError) Text("Impossible de lire la sauvegarde locale.") else CircularProgressIndicator()
        }
        return
    }
    val context = androidx.compose.ui.platform.LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val export = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { uri ->
        if (uri != null) {
            val report = state
            scope.launch {
                val written = withContext(Dispatchers.IO) {
                    runCatching {
                        val output = context.contentResolver.openOutputStream(uri) ?: error("Sortie inaccessible")
                        output.use { writeReport(report, it) }
                    }.isSuccess
                }
                snackbar.showSnackbar(if (written) "Rapport PDF enregistré" else "Impossible d’enregistrer le rapport")
            }
        }
    }
    val signals = remember(context) { AlertSignals(context.applicationContext) }
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    Scaffold(
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            Row(
                Modifier.fillMaxWidth().statusBarsPadding().padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Image(painterResource(R.drawable.ecair_logo), null, Modifier.size(46.dp))
                Column {
                    Text("ECAir", style = MaterialTheme.typography.headlineSmall)
                    Text("Surveillance ARI — suivi des porteurs")
                    if (state.teams.any { it.status == Status.ACTIVE } && !state.serviceRunning) {
                        Text("Surveillance en arrière-plan indisponible", color = MaterialTheme.colorScheme.error)
                    }
                    if (state.storageError) Text("Sauvegarde locale indisponible", color = MaterialTheme.colorScheme.error)
                }
            }
        },
        bottomBar = {
            NavigationBar {
                destinations.forEachIndexed { index, title ->
                    val route = "tab$index"
                    NavigationBarItem(
                        selected = entry?.destination?.route == route,
                        onClick = {
                            nav.navigate(route) {
                                launchSingleTop = true
                                restoreState = true
                                popUpTo("tab0") { saveState = true }
                            }
                        },
                        icon = {},
                        label = { Text(title, maxLines = 1) },
                        alwaysShowLabel = true
                    )
                }
            }
        }
    ) { padding ->
        NavHost(nav, "tab0", Modifier.padding(padding)) {
            composable("tab0") { TeamsScreen(state, model) }
            composable("tab1") {
                LazyColumn(
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item { Text("Progression alarmes", style = MaterialTheme.typography.titleLarge) }
                    val engaged = state.teams.filter { it.status != Status.READY }
                    if (engaged.isEmpty()) item { Text("Aucune équipe engagée") }
                    items(engaged, key = Team::id) { team ->
                        ElevatedCard(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(team.label, style = MaterialTheme.typography.titleMedium)
                                Text(duration(team.elapsed(state.now)))
                                val elapsed = team.elapsed(state.now)
                                val next = team.thresholds.sorted().firstOrNull { it * 60_000L > elapsed }
                                Text(next?.let { "Prochaine alarme dans ${duration(it * 60_000L - elapsed)}" }
                                    ?: "Tous les seuils temporels sont atteints")
                                team.people.minOfOrNull(Person::pressure)?.let { Text("Pression minimale • $it bar") }
                            }
                        }
                    }
                }
            }
            composable("tab2") {
                LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item {
                        Text("Historique des alertes", style = MaterialTheme.typography.titleLarge)
                        OutlinedButton(onClick = { export.launch("ECAir-surveillance.pdf") }) { Text("Exporter le PDF") }
                    }
                    if (state.journal.isEmpty()) item { Text("Aucune alerte") }
                    items(state.journal) { item ->
                        Column {
                            Text(item.alert.teamLabel, style = MaterialTheme.typography.titleMedium)
                            Text(item.alert.message)
                            Text(if (item.validatedAt == null) "Active" else "Validée")
                            item.controls.forEach { control ->
                                control.people.forEachIndexed { index, person ->
                                    Text("${person.name.ifBlank { "Porteur ${index + 1}" }} • ${person.pressure} bar")
                                }
                            }
                        }
                    }
                }
            }
            composable("tab3") {
                var confirmReset by rememberSaveable { mutableStateOf(false) }
                Column(
                    Modifier.padding(16.dp).verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text("Réglages surveillance ARI", style = MaterialTheme.typography.titleLarge)
                    Text("Les notifications permettent de retrouver la surveillance et de couper les signaux depuis Android.")
                    TextButton(onClick = {
                        context.startActivity(android.content.Intent(
                            android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS
                        ).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, context.packageName))
                    }) { Text("Notifications Android") }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("Exiger le nom des porteurs", Modifier.weight(1f))
                        Switch(state.namesRequired, model::requireNames)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("Signal sonore", Modifier.weight(1f))
                        Switch(state.soundEnabled, model::enableSound)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("Vibrations", Modifier.weight(1f))
                        Switch(state.vibrationEnabled, model::enableVibration)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        val available = remember(signals) { signals.torchId != null }
                        Text(if (available) "Flash" else "Flash indisponible", Modifier.weight(1f))
                        Switch(state.flashEnabled && available, model::enableFlash, enabled = available)
                    }
                    OutlinedButton(onClick = { confirmReset = true }) { Text("Réinitialiser la surveillance") }
                }
                if (confirmReset) {
                    AlertDialog(
                        onDismissRequest = { confirmReset = false },
                        title = { Text("Réinitialiser la surveillance ?") },
                        text = { Text("Les équipes, les réglages et l’historique de cette intervention seront effacés.") },
                        confirmButton = {
                            TextButton(onClick = {
                                confirmReset = false
                                model.reset()
                            }) { Text("Réinitialiser") }
                        },
                        dismissButton = { TextButton(onClick = { confirmReset = false }) { Text("Annuler") } }
                    )
                }
            }
        }
    }
    if (state.interrupted) {
        AlertDialog(
            onDismissRequest = model::dismissInterruption,
            title = { Text("Surveillance interrompue") },
            text = { Text("Les équipes engagées ont été mises en pause. Vérifie leur état avant de reprendre.") },
            confirmButton = { Button(onClick = model::dismissInterruption) { Text("Compris") } }
        )
    } else state.alert?.let { alert ->
        AlertDialog(
            onDismissRequest = {},
            title = { Text(alert.teamLabel) },
            text = { Text(alert.message) },
            confirmButton = { Button(onClick = model::acknowledge) { Text("Valider") } },
            dismissButton = { TextButton(onClick = model::silence) { Text("Couper les signaux") } }
        )
    }
}

@Composable
private fun TeamsScreen(state: ScreenState, model: SurveillanceViewModel) {
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            ElevatedCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Données générales", style = MaterialTheme.typography.titleLarge)
                    Field("Adresse", state.intervention.address) { value -> model.editIntervention { it.copy(address = value) } }
                    Field("Chef d’intervention", state.intervention.chief) { value -> model.editIntervention { it.copy(chief = value) } }
                    Field("Surveillant", state.intervention.supervisor) { value -> model.editIntervention { it.copy(supervisor = value) } }
                    Field("Numéro SAE", state.intervention.sae) { value -> model.editIntervention { it.copy(sae = value) } }
                }
            }
        }
        item {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("Équipes", Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
                Button(onClick = model::addTeam) { Text("Ajouter") }
            }
        }
        items(state.teams, key = Team::id) { team ->
            TeamCard(team, state, model)
        }
    }
}

@Composable
private fun TeamCard(team: Team, state: ScreenState, model: SurveillanceViewModel) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val askNotifications = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {}
    ElevatedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Field("Nom équipe", team.label) { value -> model.editTeam(team.id) { it.copy(label = value) } }
            Field("Mission", team.mission) { value -> model.editTeam(team.id) { it.copy(mission = value) } }
            var expanded by remember { mutableStateOf(false) }
            TextButton(onClick = { expanded = !expanded }) { Text(if (expanded) "Masquer les réglages équipe" else "Bouteille et alarmes") }
            if (expanded) TeamEquipment(team) { change -> model.editTeam(team.id, change) }
            Text(when (team.status) {
                Status.READY -> "Prête"
                Status.ACTIVE -> "Engagée"
                Status.PAUSED -> "Pause"
            } + " • " + duration(team.elapsed(state.now)))
            val canStart = !state.namesRequired || team.people.all { it.name.isNotBlank() }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    enabled = team.status == Status.ACTIVE || canStart,
                    onClick = {
                        val now = SystemClock.elapsedRealtime()
                        model.editTeam(team.id) { if (it.status == Status.ACTIVE) it.pause(now) else it.start(now) }
                        if (team.status != Status.ACTIVE) {
                            SurveillanceService.start(context)
                            if (android.os.Build.VERSION.SDK_INT >= 33 &&
                                context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) !=
                                android.content.pm.PackageManager.PERMISSION_GRANTED &&
                                !state.notificationsRequested
                            ) {
                                model.markNotificationsRequested()
                                askNotifications.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                            }
                        }
                    }
                ) {
                    Text(when (team.status) {
                        Status.READY -> "Commencer"
                        Status.ACTIVE -> "Pause"
                        Status.PAUSED -> "Reprendre"
                    })
                }
                OutlinedButton(
                    enabled = team.status != Status.READY,
                    onClick = { model.editTeam(team.id, Team::stop) }
                ) { Text("Stop") }
            }
            if (!canStart) Text("Renseigne le nom de chaque porteur.")
            team.people.forEachIndexed { index, person ->
                fun update(transform: (Person) -> Person) = model.editTeam(team.id) { current ->
                    current.copy(people = current.people.mapIndexed { i, value -> if (i == index) transform(value) else value })
                }
                HorizontalDivider()
                Text("Porteur ${index + 1}", style = MaterialTheme.typography.titleMedium)
                Field("Nom", person.name) { value -> update { it.copy(name = value) } }
                Field("NIP", person.nip) { value -> update { it.copy(nip = value) } }
                var pressureText by remember(person.pressure) { mutableStateOf(person.pressure.toString()) }
                OutlinedTextField(
                    value = pressureText,
                    onValueChange = { value ->
                        if (value.isEmpty()) pressureText = ""
                        else value.toIntOrNull()?.takeIf { it in 0..team.startPressure }?.let { pressure ->
                            pressureText = value
                            update { it.copy(pressure = pressure) }
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text("Pression (bar)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true
                )
                if (team.people.size > 1) {
                    TextButton(onClick = {
                        model.editTeam(team.id) { current ->
                            current.copy(people = current.people.filterIndexed { i, _ -> i != index })
                        }
                    }) { Text("Retirer le porteur") }
                }
            }
            TextButton(onClick = {
                model.editTeam(team.id) { it.copy(people = it.people + Person(pressure = it.startPressure)) }
            }) { Text("Ajouter un porteur") }
            OutlinedButton(onClick = { model.recordPressure(team) }) { Text("Contrôle pression") }
            TextButton(
                enabled = team.status == Status.READY,
                onClick = { model.removeTeam(team.id) }
            ) { Text("Supprimer l’équipe") }
        }
    }
}


@Composable
private fun TeamEquipment(team: Team, edit: ((Team) -> Team) -> Unit) {
    Choice("Type de bouteille", team.bottleType, listOf("Composite", "Alu")) { value ->
        edit { it.copy(bottleType = value) }
    }
    Choice("Mode", team.bottleMode, listOf("mono", "bi")) { value -> edit { it.copy(bottleMode = value) } }
    Choice("Volume (L)", team.volume.toString(), listOf("4.0", "6.0", "6.8", "9.0")) { value ->
        edit { it.copy(volume = value.toDouble()) }
    }
    Choice("Pression de départ (bar)", team.startPressure.toString(), listOf("200", "250", "300")) { value ->
        val pressure = value.toInt()
        edit { current ->
            current.copy(startPressure = pressure, people = current.people.map { it.copy(pressure = it.pressure.coerceAtMost(pressure)) })
        }
    }
    team.thresholds.forEachIndexed { index, minutes ->
        var text by remember(minutes) { mutableStateOf(minutes.toString()) }
        OutlinedTextField(
            value = text,
            onValueChange = { value ->
                if (value.isEmpty()) text = ""
                else value.toIntOrNull()?.takeIf { it in 1..180 }?.let { threshold ->
                    text = value
                    edit { current ->
                        current.copy(thresholds = current.thresholds.mapIndexed { i, old -> if (i == index) threshold else old })
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            label = { Text("Alarme ${index + 1} (min)") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true
        )
    }
}

@Composable
private fun Choice(label: String, value: String, options: List<String>, select: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        OutlinedButton(onClick = { open = true }) { Text("$label • $value") }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            options.forEach { option ->
                DropdownMenuItem(text = { Text(option) }, onClick = { select(option); open = false })
            }
        }
    }
}

@Composable
private fun Field(label: String, value: String, change: (String) -> Unit) {
    OutlinedTextField(value, change, Modifier.fillMaxWidth(), label = { Text(label) }, singleLine = true)
}

internal fun duration(millis: Long): String {
    val seconds = millis / 1_000
    return "%02d:%02d".format(seconds / 60, seconds % 60)
}
