from django.urls import path
from . import views

urlpatterns = [
    path('api/tasks/', views.task_list),
    path('api/tasks/<int:pk>/', views.task_detail),
    path('api/tasks/reorder/', views.reorder_tasks),
    path('api/tasks/<int:task_id>/subtasks/', views.subtasks),
    path('api/subtasks/<int:pk>/', views.subtask_detail),
    path('api/lists/', views.task_lists),
    path('api/lists/<int:pk>/', views.task_list_detail),
]
