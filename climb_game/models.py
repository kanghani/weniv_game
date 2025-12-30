from django.db import models

class Score(models.Model):
    nickname = models.CharField(max_length=10)
    steps = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.nickname} - {self.steps}"
