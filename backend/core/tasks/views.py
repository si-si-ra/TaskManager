from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.utils import timezone
from datetime import timedelta
import json
from .models import SubTask, Task, TaskList
from .serializers import SubTaskSerializer, TaskListSerializer, TaskSerializer


def ensure_default_lists():
    defaults = [
        ('tasks', 'All Tasks', 'ti-home', '#1e4d9b'),
        ('study', 'Study', 'ti-book', '#7c3aed'),
        ('work', 'Work', 'ti-briefcase', '#0f766e'),
        ('personal', 'Personal', 'ti-heart', '#db2777'),
    ]
    for key, name, icon, color in defaults:
        TaskList.objects.get_or_create(
            key=key,
            defaults={'name': name, 'icon': icon, 'color': color},
        )


def next_due_date(due_date, repeat):
    if not due_date or repeat == 'none':
        return due_date
    if repeat == 'daily':
        return due_date + timedelta(days=1)
    if repeat == 'weekly':
        return due_date + timedelta(days=7)
    if repeat == 'monthly':
        month = due_date.month + 1
        year = due_date.year + (month - 1) // 12
        month = ((month - 1) % 12) + 1
        day = min(due_date.day, 28)
        return due_date.replace(year=year, month=month, day=day)
    return due_date


@csrf_exempt
@require_http_methods(["GET", "POST"])
def task_list(request):
    if request.method == "GET":
        tasks = Task.objects.all().order_by('order', '-starred', 'completed', '-created_at')

        # filtering
        list_name = request.GET.get('list')
        priority = request.GET.get('priority')
        starred = request.GET.get('starred')
        search = request.GET.get('search')
        view = request.GET.get('view')  # 'my_day', 'planned', or 'all'

        if list_name:
            tasks = tasks.filter(list_name=list_name)
        if priority:
            tasks = tasks.filter(priority=priority)
        if starred:
            tasks = tasks.filter(starred=True)
        if search:
            tasks = tasks.filter(title__icontains=search)
        
        # Date-based views
        today = timezone.now().date()
        if view == 'my_day':
            tasks = tasks.filter(due_date=today)
        elif view == 'planned':
            tasks = tasks.filter(due_date__isnull=False).order_by('due_date', '-starred', 'completed')
        elif view == 'important':
            tasks = tasks.filter(starred=True)

        serializer = TaskSerializer(tasks, many=True)
        return JsonResponse(serializer.data, safe=False)

    if request.method == "POST":
        data = json.loads(request.body)
        if 'order' not in data:
            data['order'] = Task.objects.count()
        serializer = TaskSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return JsonResponse(serializer.data, status=201)
        return JsonResponse(serializer.errors, status=400)



@csrf_exempt
@require_http_methods(["GET", "PUT", "DELETE"])
def task_detail(request, pk):
    try:
        task = Task.objects.get(pk=pk)
    except Task.DoesNotExist:
        return JsonResponse({"error": "Task not found"}, status=404)

    if request.method == "GET":
        serializer = TaskSerializer(task)
        return JsonResponse(serializer.data)

    if request.method == "PUT":
        data = json.loads(request.body)
        if task.repeat != 'none' and data.get('completed') is True and not task.completed:
            data['completed'] = False
            data['due_date'] = next_due_date(task.due_date, task.repeat).isoformat() if task.due_date else None
        serializer = TaskSerializer(task, data=data)
        if serializer.is_valid():
            serializer.save()
            return JsonResponse(serializer.data)
        return JsonResponse(serializer.errors, status=400)

    if request.method == "DELETE":
        task.delete()
        return JsonResponse({"message": "deleted"}, status=204)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def task_lists(request):
    ensure_default_lists()

    if request.method == "GET":
        serializer = TaskListSerializer(TaskList.objects.all(), many=True)
        return JsonResponse(serializer.data, safe=False)

    data = json.loads(request.body)
    serializer = TaskListSerializer(data=data)
    if serializer.is_valid():
        serializer.save()
        return JsonResponse(serializer.data, status=201)
    return JsonResponse(serializer.errors, status=400)


@csrf_exempt
@require_http_methods(["PUT", "DELETE"])
def task_list_detail(request, pk):
    try:
        task_list_obj = TaskList.objects.get(pk=pk)
    except TaskList.DoesNotExist:
        return JsonResponse({"error": "List not found"}, status=404)

    if request.method == "PUT":
        data = json.loads(request.body)
        serializer = TaskListSerializer(task_list_obj, data=data)
        if serializer.is_valid():
            serializer.save()
            return JsonResponse(serializer.data)
        return JsonResponse(serializer.errors, status=400)

    if request.method == "DELETE":
        Task.objects.filter(list_name=task_list_obj.key).update(list_name='tasks')
        task_list_obj.delete()
        return JsonResponse({"message": "deleted"}, status=204)


@csrf_exempt
@require_http_methods(["POST"])
def reorder_tasks(request):
    data = json.loads(request.body)
    for index, task_id in enumerate(data.get('ids', [])):
        Task.objects.filter(pk=task_id).update(order=index)
    return JsonResponse({"message": "reordered"})


@csrf_exempt
@require_http_methods(["POST"])
def subtasks(request, task_id):
    try:
        task = Task.objects.get(pk=task_id)
    except Task.DoesNotExist:
        return JsonResponse({"error": "Task not found"}, status=404)

    data = json.loads(request.body)
    data['order'] = data.get('order', task.subtasks.count())
    serializer = SubTaskSerializer(data=data)
    if serializer.is_valid():
        serializer.save(task=task)
        return JsonResponse(TaskSerializer(task).data, status=201)
    return JsonResponse(serializer.errors, status=400)


@csrf_exempt
@require_http_methods(["PUT", "DELETE"])
def subtask_detail(request, pk):
    try:
        subtask = SubTask.objects.get(pk=pk)
    except SubTask.DoesNotExist:
        return JsonResponse({"error": "Subtask not found"}, status=404)

    task = subtask.task
    if request.method == "PUT":
        data = json.loads(request.body)
        serializer = SubTaskSerializer(subtask, data=data)
        if serializer.is_valid():
            serializer.save(task=task)
            return JsonResponse(TaskSerializer(task).data)
        return JsonResponse(serializer.errors, status=400)

    subtask.delete()
    return JsonResponse(TaskSerializer(task).data)
