from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .models import Score
import json

def index(request):
    # Get top 10 scores
    top_scores = Score.objects.order_by('-steps')[:10]
    return render(request, 'game.html', {'scores': top_scores})

@csrf_exempt
def save_score(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            nickname = data.get('nickname')
            steps = data.get('steps')
            
            if nickname and steps is not None:
                Score.objects.create(nickname=nickname, steps=steps)
                return JsonResponse({'message': 'Success', 'status': 200})
            return JsonResponse({'message': 'Invalid data'}, status=400)
        except Exception as e:
            return JsonResponse({'message': str(e)}, status=500)
    elif request.method == 'GET':
         # API to fetch latest scores if needed (JSON format)
        top_scores = list(Score.objects.order_by('-steps')[:10].values('nickname', 'steps'))
        return JsonResponse({'scores': top_scores}, safe=False)
        
    return JsonResponse({'message': 'Method not allowed'}, status=405)
