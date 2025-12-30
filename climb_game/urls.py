from django.urls import path
from . import views

urlpatterns = [
    path('', views.index, name='index'),
    path('api/scores/', views.save_score, name='save_score'),
]
