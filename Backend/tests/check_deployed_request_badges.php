<?php
// Explicit one-shot hosting check; read-only and writes only its private result marker.
if(PHP_SAPI!=='cli'||($argv[1]??'')!=='--check'||!preg_match('/^request-badges-check-[a-f0-9]{16}\.json$/D',$argv[2]??''))exit(2);
chdir(dirname(__DIR__));require 'vendor/codeigniter4/framework/system/util_bootstrap.php';
$counts=(new \App\Libraries\SiteRequests())->newCounts();
$layout=file_get_contents(APPPATH.'Views/cms/layout.php');$css=file_get_contents(FCPATH.'cms/admin.css');
$result=['counts'=>$counts,'allMatchesTypes'=>$counts['all']===array_sum(array_intersect_key($counts,\App\Libraries\SiteRequests::TYPES)),'layoutBadge'=>str_contains($layout,'request-count'),'cssBadge'=>str_contains($css,'.request-count'),'bookingEmailPreserved'=>str_contains(file_get_contents(APPPATH.'Libraries/SiteRequests.php'),'BookingNotification')];
$ok=!in_array(false,$result,true);file_put_contents(WRITEPATH.$argv[2],json_encode($result,JSON_UNESCAPED_UNICODE));echo json_encode($result,JSON_UNESCAPED_UNICODE)."\n";exit($ok?0:1);
