(function () {
      "use strict";

      var STORAGE_KEY = "ritmo-notes-v1";
      var STATUS = ["planned", "doing", "done"];
      var LABELS = { planned: "Planejada", doing: "Em tratamento", done: "Concluída" };
      var data;
      var activeFilter = "all";
      var selectedSprint = null;
      var draggedTask = null;

      function todayString() {
        return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
      }

      function dateString(value) {
        if (!value) return "Sem prazo";
        return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" }).format(new Date(value + "T12:00:00"));
      }

      function seedData() {
        var sprintId = "sprint-1";
        return {
          sprints: [{ id: sprintId, name: "Sprint 01", detail: "Organize a semana e avance no seu ritmo." }],
          tasks: []
        };
      }

      function loadData() {
        try {
          var saved = localStorage.getItem(STORAGE_KEY);
          if (!saved) return seedData();
          var parsed = JSON.parse(saved);
          if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.sprints) || parsed.sprints.length === 0) return seedData();
          return parsed;
        } catch (error) {
          console.error("Não foi possível carregar as demandas salvas.", error);
          return seedData();
        }
      }

      function saveData() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (error) {
          console.error("Não foi possível salvar as demandas.", error);
          showToast("Não foi possível salvar. Verifique o espaço disponível no navegador.");
        }
      }

      function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function (char) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
        });
      }

      function currentSprint() {
        return data.sprints.find(function (sprint) { return sprint.id === selectedSprint; }) || data.sprints[0];
      }

      function showToast(message) {
        var existing = document.querySelector(".toast");
        if (existing) existing.remove();
        var toast = document.createElement("div");
        toast.className = "toast";
        toast.setAttribute("role", "status");
        toast.textContent = message;
        document.body.appendChild(toast);
        window.setTimeout(function () { toast.remove(); }, 2600);
      }

      function renderSprints() {
        var list = document.getElementById("sprint-list");
        var select = document.getElementById("task-sprint");
        list.innerHTML = "";
        select.innerHTML = "";
        data.sprints.forEach(function (sprint) {
          var count = data.tasks.filter(function (task) { return task.sprintId === sprint.id; }).length;
          var button = document.createElement("button");
          button.className = "sprint-nav" + (sprint.id === selectedSprint ? " active" : "");
          button.type = "button";
          button.innerHTML = '<span class="sprint-dot"></span><span>' + escapeHtml(sprint.name) + '</span><small>' + count + '</small>';
          button.addEventListener("click", function () {
            selectedSprint = sprint.id;
            render();
          });
          list.appendChild(button);

          var option = document.createElement("option");
          option.value = sprint.id;
          option.textContent = sprint.name;
          option.selected = sprint.id === selectedSprint;
          select.appendChild(option);
        });
      }

      function renderTask(task) {
        var priority = { alta: "Alta", media: "Média", baixa: "Baixa" }[task.priority] || "Média";
        var nextStatus = STATUS[(STATUS.indexOf(task.status) + 1) % STATUS.length];
        var nextLabel = LABELS[nextStatus];
        var description = task.description ? '<p class="task-description">' + escapeHtml(task.description) + '</p>' : "";
        var dueDate = task.dueDate ? dateString(task.dueDate) : "Adicionada " + dateString(new Date(task.createdAt).toISOString().slice(0, 10));
        return '<article class="task-card" draggable="true" data-task-id="' + escapeHtml(task.id) + '">' +
          '<div class="task-top"><div><h3 class="task-title">' + escapeHtml(task.title) + '</h3>' + description + '</div><span class="priority ' + escapeHtml(task.priority) + '">' + priority + '</span></div>' +
          '<div class="task-footer"><span class="task-date">' + escapeHtml(dueDate) + '</span><div class="task-actions">' +
          '<button class="task-action" data-action="advance" aria-label="Mover para ' + escapeHtml(nextLabel) + '" title="Mover para ' + escapeHtml(nextLabel) + '">→</button>' +
          '<button class="task-action delete" data-action="delete" aria-label="Excluir demanda" title="Excluir">×</button>' +
          '</div></div></article>';
      }

      function renderBoard() {
        var query = document.getElementById("search").value.trim().toLocaleLowerCase("pt-BR");
        var sprintTasks = data.tasks.filter(function (task) { return task.sprintId === selectedSprint; });
        var visibleTasks = sprintTasks.filter(function (task) {
          var matchesFilter = activeFilter === "all" || task.status === activeFilter;
          var matchesQuery = !query || (task.title + " " + (task.description || "")).toLocaleLowerCase("pt-BR").includes(query);
          return matchesFilter && matchesQuery;
        });

        STATUS.forEach(function (status) {
          var tasks = visibleTasks.filter(function (task) { return task.status === status; });
          document.getElementById("list-" + status).innerHTML = tasks.length
            ? tasks.map(renderTask).join("")
            : '<div class="empty"><span>✦</span>' + (query ? "Nenhuma demanda encontrada." : "Tudo tranquilo por aqui.") + '</div>';
          document.getElementById("column-" + status).textContent = String(tasks.length);
        });

        var sprint = currentSprint();
        document.getElementById("sprint-title").textContent = sprint.name;
        document.getElementById("sprint-subtitle").textContent = sprint.detail || "Pequenos passos, grandes avanços.";
        var completed = sprintTasks.filter(function (task) { return task.status === "done"; }).length;
        var progress = sprintTasks.length ? Math.round(completed / sprintTasks.length * 100) : 0;
        document.getElementById("progress-label").textContent = progress + "%";
        document.getElementById("progress-fill").style.width = progress + "%";
      }

      function renderStats() {
        var counts = { all: data.tasks.length, planned: 0, doing: 0, done: 0 };
        data.tasks.forEach(function (task) { if (counts[task.status] !== undefined) counts[task.status]++; });
        document.getElementById("count-all").textContent = String(counts.all);
        STATUS.forEach(function (status) {
          document.getElementById("count-" + status).textContent = String(counts[status]);
          document.getElementById("stat-" + status).textContent = String(counts[status]);
        });
        document.getElementById("stat-total").textContent = String(counts.all);
      }

      function render() {
        renderSprints();
        renderStats();
        renderBoard();
        document.querySelectorAll(".nav-item").forEach(function (item) {
          item.classList.toggle("active", item.dataset.filter === activeFilter);
        });
      }

      function moveTask(id, status) {
        var task = data.tasks.find(function (item) { return item.id === id; });
        if (!task || !STATUS.includes(status)) return;
        task.status = status;
        if (status === "done") task.completedAt = Date.now();
        else delete task.completedAt;
        saveData();
        render();
      }

      var dialog = document.getElementById("task-dialog");
      document.getElementById("today").textContent = todayString();
      data = loadData();
      selectedSprint = data.sprints[0].id;
      render();

      document.querySelectorAll(".nav-item").forEach(function (item) {
        item.addEventListener("click", function () {
          activeFilter = item.dataset.filter;
          render();
        });
      });

      document.getElementById("search").addEventListener("input", renderBoard);
      document.getElementById("open-task").addEventListener("click", function () { dialog.showModal(); document.getElementById("task-title").focus(); });
      document.getElementById("close-task").addEventListener("click", function () { dialog.close(); });
      document.getElementById("cancel-task").addEventListener("click", function () { dialog.close(); });
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });

      document.getElementById("task-form").addEventListener("submit", function (event) {
        event.preventDefault();
        var form = new FormData(event.currentTarget);
        var title = String(form.get("title") || "").trim();
        if (!title) return;
        data.tasks.unshift({
          id: "task-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
          title: title,
          description: String(form.get("description") || "").trim(),
          status: "planned",
          priority: String(form.get("priority") || "media"),
          sprintId: String(form.get("sprint") || selectedSprint),
          createdAt: Date.now()
        });
        saveData();
        event.currentTarget.reset();
        document.getElementById("task-priority").value = "media";
        dialog.close();
        activeFilter = "all";
        selectedSprint = String(form.get("sprint") || selectedSprint);
        render();
        showToast("Demanda adicionada à sprint. Bom trabalho!");
      });

      document.getElementById("add-sprint").addEventListener("click", function () {
        var name = window.prompt("Qual será o nome da nova sprint?");
        if (name === null) return;
        name = name.trim();
        if (!name) {
          showToast("Digite um nome para criar a sprint.");
          return;
        }
        var sprint = { id: "sprint-" + Date.now().toString(36), name: name.slice(0, 32), detail: "Um novo ciclo para avançar no seu ritmo." };
        data.sprints.push(sprint);
        selectedSprint = sprint.id;
        saveData();
        render();
        showToast("Sprint criada. Agora é só planejar!");
      });

      document.querySelector(".board").addEventListener("click", function (event) {
        var button = event.target.closest("[data-action]");
        if (!button) return;
        var card = button.closest("[data-task-id]");
        if (!card) return;
        var task = data.tasks.find(function (item) { return item.id === card.dataset.taskId; });
        if (!task) return;
        if (button.dataset.action === "advance") {
          moveTask(task.id, STATUS[(STATUS.indexOf(task.status) + 1) % STATUS.length]);
          showToast("Status atualizado: " + LABELS[data.tasks.find(function (item) { return item.id === task.id; }).status] + ".");
        } else if (button.dataset.action === "delete" && window.confirm('Excluir a demanda "' + task.title + '"?')) {
          data.tasks = data.tasks.filter(function (item) { return item.id !== task.id; });
          saveData();
          render();
          showToast("Demanda excluída.");
        }
      });

      document.querySelector(".board").addEventListener("dragstart", function (event) {
        var card = event.target.closest("[data-task-id]");
        if (!card) return;
        draggedTask = card.dataset.taskId;
        card.classList.add("dragging");
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", draggedTask);
      });
      document.querySelector(".board").addEventListener("dragend", function (event) {
        var card = event.target.closest("[data-task-id]");
        if (card) card.classList.remove("dragging");
        document.querySelectorAll(".column.drag-over").forEach(function (column) { column.classList.remove("drag-over"); });
        draggedTask = null;
      });
      document.querySelectorAll(".column").forEach(function (column) {
        column.addEventListener("dragover", function (event) {
          event.preventDefault();
          column.classList.add("drag-over");
        });
        column.addEventListener("dragleave", function (event) {
          if (!column.contains(event.relatedTarget)) column.classList.remove("drag-over");
        });
        column.addEventListener("drop", function (event) {
          event.preventDefault();
          column.classList.remove("drag-over");
          var taskId = draggedTask || event.dataTransfer.getData("text/plain");
          if (taskId) {
            moveTask(taskId, column.dataset.status);
            showToast("Status atualizado: " + LABELS[column.dataset.status] + ".");
          }
        });
      });
    }());
