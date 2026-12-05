<?php
namespace App\Controllers;

use App\Libraries\SiteAnalytics;

class AdminAnalytics extends BaseController
{
    public function index()
    {
        $report=(new SiteAnalytics())->report();
        return view('cms/analytics',$report+['title'=>'آمار بازدید','activeGroup'=>'analytics','sectionId'=>'analytics']);
    }
}
